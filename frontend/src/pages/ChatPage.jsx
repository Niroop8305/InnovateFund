import React, { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import {
  MessageSquare,
  Send,
  Search,
  Plus,
  MoreVertical,
  Phone,
  Video,
  Paperclip,
  Smile,
  X,
  FileText,
  Download,
  Trash2,
  CheckSquare,
} from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { api } from "../services/api";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import Modal from "../components/ui/Modal";
import toast from "react-hot-toast";

const ChatPage = () => {
  const { user } = useAuth();
  const { socket, joinChat, leaveChat, startTyping, stopTyping, isUserOnline } =
    useSocket();
  const queryClient = useQueryClient();
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const location = useLocation();

  const [selectedChat, setSelectedChat] = useState(null);
  const [message, setMessage] = useState("");
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [newChatUser, setNewChatUser] = useState("");
  const [typingUsers, setTypingUsers] = useState(new Set());
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedMessages, setSelectedMessages] = useState(new Set());
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  // Fetch chats
  const { data: chatsData, isLoading: chatsLoading } = useQuery(
    "chats",
    api.chat.getChats
  );

  // Fetch messages for selected chat
  const { data: messagesData, isLoading: messagesLoading } = useQuery(
    ["messages", selectedChat?._id],
    () => api.chat.getMessages(selectedChat._id, { page: 1, limit: 50 }),
    { enabled: !!selectedChat }
  );

  // Search users for new chat
  const { data: usersData, isLoading: usersLoading } = useQuery(
    ["searchUsers", newChatUser],
    () => api.users.searchUsers({ q: newChatUser, page: 1, limit: 10 }),
    { enabled: newChatUser.length > 2 }
  );

  const chats = chatsData?.data?.chats || [];
  const messages = (messagesData?.data?.messages || []).map((m) => {
    if (m.sender && m.sender._id) return m;
    if (m.senderId) {
      return {
        ...m,
        sender: {
          _id: m.senderId,
          name: m.sender?.name || "User",
          profilePicture: m.sender?.profilePicture || "",
        },
      };
    }
    return m;
  });
  const searchUsers = usersData?.data?.users || [];

  // Send message mutation
  const sendMessageMutation = useMutation(
    (data) => api.chat.sendMessage(selectedChat._id, data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["messages", selectedChat._id]);
        queryClient.invalidateQueries("chats");
        setMessage("");
        setSelectedFiles([]);
        setShowEmojiPicker(false);
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to send message");
      },
    }
  );

  // Create chat mutation
  const createChatMutation = useMutation(
    (participantId) => api.chat.createChat({ participantId }),
    {
      onSuccess: (response) => {
        queryClient.invalidateQueries("chats");
        setSelectedChat(response.data.chat);
        setShowNewChatModal(false);
        setNewChatUser("");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to create chat");
      },
    }
  );

  // Delete chat mutation
  const deleteChatMutation = useMutation(
    (chatId) => api.chat.deleteChat(chatId),
    {
      onSuccess: () => {
        queryClient.invalidateQueries("chats");
        setSelectedChat(null);
        toast.success("Chat deleted");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to delete chat");
      },
    }
  );

  // Delete message mutation
  const deleteMessageMutation = useMutation(
    ({ chatId, messageId, type }) => api.chat.deleteMessage(chatId, messageId, type),
    {
      onSuccess: (data, variables) => {
        // Optimistically update the message in cache
        queryClient.setQueryData(["messages", variables.chatId], (old) => {
          if (!old || !old.data) return old;
          return {
            ...old,
            data: {
              ...old.data,
              messages: variables.type === 'me'
                ? old.data.messages.filter((m) => m._id !== variables.messageId)
                : old.data.messages.map((m) =>
                  m._id === variables.messageId
                    ? { ...m, isDeleted: true, content: "This message was deleted", attachments: [] }
                    : m
                ),
            },
          };
        });
        toast.success(variables.type === 'me' ? "Message hidden for you" : "Message deleted for everyone");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to delete message");
      },
    }
  );

  // Socket event handlers
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = ({ chatId, message: newMessage }) => {
      if (selectedChat?._id === chatId) {
        queryClient.setQueryData(["messages", chatId], (old) => {
          if (!old || !old.data) return old;
          const exists = old.data.messages.some((m) => m._id === newMessage._id);
          if (exists) return old;
          return {
            ...old,
            data: {
              ...old.data,
              messages: [...old.data.messages, newMessage],
            },
          };
        });
      }
      queryClient.invalidateQueries("chats");
    };

    const handleUserTyping = ({ userId, chatId }) => {
      if (selectedChat?._id === chatId) {
        setTypingUsers((prev) => new Set(prev).add(userId));
      }
    };

    const handleUserStopTyping = ({ userId, chatId }) => {
      if (selectedChat?._id === chatId) {
        setTypingUsers((prev) => {
          const newSet = new Set(prev);
          newSet.delete(userId);
          return newSet;
        });
      }
    };

    const handleMessageDeleted = ({ chatId, messageId }) => {
      if (selectedChat?._id === chatId) {
        queryClient.setQueryData(["messages", chatId], (old) => {
          if (!old || !old.data) return old;
          return {
            ...old,
            data: {
              ...old.data,
              messages: old.data.messages.map((m) =>
                m._id === messageId
                  ? { ...m, isDeleted: true, content: "This message was deleted", attachments: [] }
                  : m
              ),
            },
          };
        });
      }
      queryClient.invalidateQueries("chats");
    };

    socket.on("new_message", handleNewMessage);
    socket.on("user_typing", handleUserTyping);
    socket.on("user_stop_typing", handleUserStopTyping);
    socket.on("message_deleted", handleMessageDeleted);

    return () => {
      socket.off("new_message", handleNewMessage);
      socket.off("user_typing", handleUserTyping);
      socket.off("user_stop_typing", handleUserStopTyping);
      socket.off("message_deleted", handleMessageDeleted);
    };
  }, [socket, selectedChat, queryClient]);

  // Join/leave chat rooms
  useEffect(() => {
    if (selectedChat) {
      joinChat(selectedChat._id);
      setIsSelectMode(false);
      setSelectedMessages(new Set());
      return () => leaveChat(selectedChat._id);
    }
  }, [selectedChat, joinChat, leaveChat]);

  // Handle incoming selectedUser from profile page
  useEffect(() => {
    if (location.state?.selectedUser && !chatsLoading) {
      const targetUser = location.state.selectedUser;
      window.history.replaceState({}, document.title);
      const existingChat = chats.find((chat) =>
        chat.participants.some((p) => p._id === targetUser._id)
      );
      if (existingChat) {
        setSelectedChat(existingChat);
      } else {
        createChatMutation.mutate(targetUser._id);
      }
    }
  }, [location.state, chatsLoading, chats]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle typing indicators
  useEffect(() => {
    let typingTimer;
    if (message && selectedChat) {
      startTyping(selectedChat._id);
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => {
        stopTyping(selectedChat._id);
      }, 1000);
    }
    return () => clearTimeout(typingTimer);
  }, [message, selectedChat, startTyping, stopTyping]);

  // Shared helper: validate and stage files
  const addFilesToStaging = (incoming) => {
    if (!selectedChat) {
      toast.error("Please select a conversation first");
      return;
    }
    const files = Array.from(incoming);
    if (selectedFiles.length + files.length > 5) {
      toast.error("You can only attach up to 5 files per message");
      return;
    }
    const valid = files.filter((f) => {
      if (f.size > 10 * 1024 * 1024) {
        toast.error(`${f.name} exceeds the 10MB limit`);
        return false;
      }
      return true;
    });
    if (valid.length) setSelectedFiles((prev) => [...prev, ...valid]);
  };

  const handleFileSelect = (e) => {
    addFilesToStaging(e.target.files);
    e.target.value = null;
  };

  // Drag-and-drop handlers
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current === 0) setIsDragging(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFilesToStaging(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  // Paste images from clipboard
  useEffect(() => {
    const handlePaste = (e) => {
      if (!selectedChat) return;
      const items = Array.from(e.clipboardData?.items || []);
      const files = items
        .filter((item) => item.kind === "file")
        .map((item) => item.getAsFile())
        .filter(Boolean);
      if (files.length > 0) addFilesToStaging(files);
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [selectedChat, selectedFiles]);

  const removeFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const onEmojiClick = (emojiObject) => {
    setMessage((prev) => prev + emojiObject.emoji);
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!selectedChat) return;
    if (!message.trim() && selectedFiles.length === 0) return;
    sendMessageMutation.mutate({
      content: message.trim(),
      files: selectedFiles,
      messageType:
        selectedFiles.length > 0 ? (message.trim() ? "mixed" : "file") : "text",
    });
  };

  const handleCreateChat = (participantId) => {
    createChatMutation.mutate(participantId);
  };

  const getOtherParticipant = (chat) => {
    return chat.participants.find((p) => p._id !== user._id);
  };

  const handleBulkDelete = async (type) => {
    const ids = Array.from(selectedMessages);
    for (const msgId of ids) {
       await deleteMessageMutation.mutateAsync({ chatId: selectedChat._id, messageId: msgId, type });
    }
    setIsSelectMode(false);
    setSelectedMessages(new Set());
    setShowBulkDeleteModal(false);
  };

  const canDeleteForEveryone = Array.from(selectedMessages).every(msgId => {
    const msg = messages.find(m => m._id === msgId);
    return msg && (msg.sender?._id || msg.senderId) === user._id;
  });

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (date) => {
    const messageDate = new Date(date);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (messageDate.toDateString() === today.toDateString()) return "Today";
    if (messageDate.toDateString() === yesterday.toDateString()) return "Yesterday";
    return messageDate.toLocaleDateString();
  };

  const filteredChats = chats.filter((chat) => {
    const otherParticipant = getOtherParticipant(chat);
    return otherParticipant?.name
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
  });

  // Render a single attachment (WhatsApp-style)
  const renderAttachment = (att, idx, isOwn) => {
    const isImage = att.fileType && att.fileType.startsWith("image/");
    const isVideo = att.fileType && att.fileType.startsWith("video/");

    if (isImage) {
      return (
        <a key={idx} href={att.fileUrl} target="_blank" rel="noopener noreferrer">
          <img
            src={att.fileUrl}
            alt={att.fileName}
            className="w-full max-h-72 object-cover block rounded-xl"
            loading="lazy"
          />
        </a>
      );
    }

    if (isVideo) {
      return (
        <video
          key={idx}
          src={att.fileUrl}
          controls
          className="w-full max-h-72 rounded-xl block bg-black"
        />
      );
    }

    // Generic file download card
    return (
      <a
        key={idx}
        href={att.fileUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-center gap-3 px-3 py-2 rounded-xl transition-colors ${
          isOwn ? "bg-white/15 hover:bg-white/25" : "bg-black/5 hover:bg-black/10"
        }`}
      >
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
            isOwn ? "bg-white/25" : "bg-primary-100"
          }`}
        >
          <FileText className={`w-4 h-4 ${isOwn ? "text-white" : "text-primary-600"}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{att.fileName}</p>
          <p className={`text-xs ${isOwn ? "text-white/60" : "text-gray-500"}`}>
            Document
          </p>
        </div>
        <Download
          className={`w-4 h-4 flex-shrink-0 ${isOwn ? "text-white/70" : "text-gray-500"}`}
        />
      </a>
    );
  };

  return (
    <div className="h-screen overflow-hidden">
      <div className="h-full bg-gray-50 dark:bg-slate-950 flex pt-16">
        {/* Sidebar */}
        <div className="w-80 bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-slate-800 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-xl font-semibold text-gray-900 dark:text-slate-100">
                Messages
              </h1>
              <Button size="sm" onClick={() => setShowNewChatModal(true)}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            <Input
              placeholder="Search conversations..."
              icon={<Search className="w-4 h-4" />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Chat List */}
          <div className="flex-1 overflow-y-auto">
            {chatsLoading ? (
              <div className="flex justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : filteredChats.length > 0 ? (
              <div className="divide-y divide-gray-200 dark:divide-slate-800">
                {filteredChats.map((chat) => {
                  const otherParticipant = getOtherParticipant(chat);
                  const isOnline = isUserOnline(otherParticipant?._id);
                  return (
                    <button
                      key={chat._id}
                      onClick={() => setSelectedChat(chat)}
                      className={`w-full p-4 text-left transition-colors focus:outline-none ${
                        selectedChat?._id === chat._id
                          ? "bg-primary-50 dark:bg-primary-900/20 border-r-2 border-primary-600 dark:border-primary-500"
                          : "hover:bg-gray-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="flex items-center">
                        <div className="relative">
                          <img
                            src={
                              otherParticipant?.profilePicture ||
                              `https://ui-avatars.com/api/?name=${otherParticipant?.name}&background=667eea&color=fff`
                            }
                            alt={otherParticipant?.name}
                            className="w-12 h-12 rounded-full object-cover"
                          />
                          {isOnline && (
                            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-slate-900" />
                          )}
                        </div>
                        <div className="ml-3 flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">
                              {otherParticipant?.name}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-slate-400">
                              {chat.lastActivity && formatTime(chat.lastActivity)}
                            </p>
                          </div>
                          {chat.lastMessage && (
                            <p className="text-sm text-gray-600 dark:text-slate-400 truncate mt-1">
                              {chat.lastMessage.content || "📎 Attachment"}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12">
                <MessageSquare className="w-12 h-12 text-gray-400 dark:text-slate-600 mb-3" />
                <p className="text-gray-500 dark:text-slate-400 text-center">
                  {searchQuery ? "No conversations found" : "No conversations yet"}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setShowNewChatModal(true)}
                >
                  Start a conversation
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div
          className="flex-1 flex flex-col relative"
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {/* Drag-and-drop overlay */}
          {isDragging && selectedChat && (
            <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-primary-600/20 dark:bg-primary-900/40 backdrop-blur-sm border-4 border-dashed border-primary-500 rounded-xl pointer-events-none">
              <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl px-10 py-8 flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-full bg-primary-100 dark:bg-primary-900/50 flex items-center justify-center">
                  <Paperclip className="w-8 h-8 text-primary-600" />
                </div>
                <p className="text-xl font-semibold text-gray-900 dark:text-slate-100">Drop files to attach</p>
                <p className="text-sm text-gray-500 dark:text-slate-400">Up to 5 files · Max 10 MB each</p>
              </div>
            </div>
          )}
          {selectedChat ? (
            <>
              {/* Chat Header */}
              <div className="bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-800 p-4 min-h-[73px]">
                {!isSelectMode ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className="relative">
                        <img
                          src={
                            getOtherParticipant(selectedChat)?.profilePicture ||
                            `https://ui-avatars.com/api/?name=${getOtherParticipant(selectedChat)?.name}&background=667eea&color=fff`
                          }
                          alt={getOtherParticipant(selectedChat)?.name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        {isUserOnline(getOtherParticipant(selectedChat)?._id) && (
                          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white dark:border-slate-900" />
                        )}
                      </div>
                      <div className="ml-3">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-slate-100">
                          {getOtherParticipant(selectedChat)?.name}
                        </h2>
                        <p className="text-sm text-gray-500 dark:text-slate-400">
                          {isUserOnline(getOtherParticipant(selectedChat)?._id)
                            ? "Online"
                            : "Offline"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => setIsSelectMode(true)} title="Select messages">
                        <CheckSquare className="w-4 h-4 text-gray-600 dark:text-slate-300" />
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Phone className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm">
                        <Video className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="sm">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => {
                          if(window.confirm("Are you sure you want to hide this chat?")) {
                            deleteChatMutation.mutate(selectedChat._id);
                          }
                        }}
                        loading={deleteChatMutation.isLoading}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between h-10">
                    <div className="flex items-center gap-3">
                      <Button variant="ghost" size="sm" onClick={() => { setIsSelectMode(false); setSelectedMessages(new Set()); }}>
                        <X className="w-4 h-4" />
                      </Button>
                      <span className="font-semibold text-gray-800 dark:text-slate-200">{selectedMessages.size} Selected</span>
                    </div>
                    {selectedMessages.size > 0 && (
                      <Button variant="ghost" size="sm" onClick={() => setShowBulkDeleteModal(true)}>
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {messagesLoading ? (
                  <div className="flex justify-center py-8">
                    <LoadingSpinner />
                  </div>
                ) : messages.length > 0 ? (
                  <>
                    {messages.map((msg, index) => {
                      const isOwn = (msg.sender?._id || msg.senderId) === user._id;
                      const showDate =
                        index === 0 ||
                        formatDate(msg.createdAt) !==
                          formatDate(messages[index - 1].createdAt);
                      const hasAttachments = msg.attachments && msg.attachments.length > 0;
                      const hasText = msg.content && msg.content.trim();

                      return (
                        <div key={msg._id}>
                          {showDate && (
                            <div className="text-center my-4">
                              <span className="bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 text-xs px-3 py-1 rounded-full">
                                {formatDate(msg.createdAt)}
                              </span>
                            </div>
                          )}

                          <div className={`flex items-center gap-2 ${isOwn ? "flex-row-reverse" : "flex-row"}`}>
                            {isSelectMode && !msg.isDeleted && (
                              <input 
                                type="checkbox" 
                                className="w-5 h-5 text-primary-600 rounded cursor-pointer border-gray-300 ml-2 mr-2"
                                checked={selectedMessages.has(msg._id)}
                                onChange={(e) => {
                                  const newSet = new Set(selectedMessages);
                                  if (e.target.checked) newSet.add(msg._id);
                                  else newSet.delete(msg._id);
                                  setSelectedMessages(newSet);
                                }}
                              />
                            )}
                            <div
                              className={`flex mb-1 flex-1 ${isOwn ? "justify-end" : "justify-start"} ${isSelectMode && !msg.isDeleted ? "cursor-pointer" : ""}`}
                              onClick={() => {
                                if (isSelectMode && !msg.isDeleted) {
                                  const newSet = new Set(selectedMessages);
                                  if (newSet.has(msg._id)) newSet.delete(msg._id);
                                  else newSet.add(msg._id);
                                  setSelectedMessages(newSet);
                                }
                              }}
                            >
                              <div
                                className={`max-w-xs lg:max-w-sm overflow-hidden rounded-2xl shadow-sm transition-all ${
                                  isSelectMode && selectedMessages.has(msg._id) ? "ring-2 ring-primary-400" : ""
                                } ${
                                  isOwn
                                    ? "bg-primary-600 text-white"
                                    : "bg-gray-200 dark:bg-slate-700 text-gray-900 dark:text-slate-100"
                                }`}
                              >
                                {/* Attachments — rendered first, edge-to-edge like WhatsApp */}
                                {hasAttachments && (
                                  <div
                                    className={
                                      msg.attachments.length === 1
                                        ? ""
                                        : "grid grid-cols-2 gap-0.5"
                                    }
                                  >
                                    {msg.attachments.map((att, idx) =>
                                      renderAttachment(att, idx, isOwn)
                                    )}
                                  </div>
                                )}

                                {/* Text content */}
                                {hasText && (
                                  <p className={`text-sm px-4 pt-2 ${msg.isDeleted ? 'italic opacity-80' : ''}`}>{msg.content}</p>
                                )}

                                {/* Timestamp */}
                                <div className="flex items-center justify-end gap-2 px-4 pb-2 pt-1">
                                  <p
                                    className={`text-xs ${
                                      isOwn ? "text-primary-100" : "text-gray-500 dark:text-slate-400"
                                    } text-right`}
                                  >
                                    {formatTime(msg.createdAt)}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Typing Indicator */}
                    {typingUsers.size > 0 && (
                      <div className="flex justify-start">
                        <div className="bg-gray-200 dark:bg-slate-700 text-gray-900 px-4 py-2 rounded-lg">
                          <div className="flex space-x-1">
                            <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" />
                            <div
                              className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                              style={{ animationDelay: "0.1s" }}
                            />
                            <div
                              className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
                              style={{ animationDelay: "0.2s" }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12">
                    <MessageSquare className="w-16 h-16 text-gray-400 mb-4" />
                    <p className="text-gray-500 text-center">
                      No messages yet. Start the conversation!
                    </p>
                  </div>
                )}
              </div>

              {/* Message Input */}
              <div className="bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-slate-800 p-4 relative">
                {/* Emoji Picker */}
                {showEmojiPicker && (
                  <div className="absolute bottom-full right-4 mb-2 z-50">
                    <EmojiPicker onEmojiClick={onEmojiClick} theme="auto" />
                  </div>
                )}

                {/* File staging area */}
                {selectedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3 p-2 bg-gray-50 dark:bg-slate-800 rounded-xl">
                    {selectedFiles.map((file, index) => {
                      const isImg = file.type.startsWith("image/");
                      return (
                        <div
                          key={index}
                          className="relative group flex items-center gap-2 bg-white dark:bg-slate-700 rounded-lg p-2 text-sm shadow-sm"
                        >
                          {isImg ? (
                            <img
                              src={URL.createObjectURL(file)}
                              alt={file.name}
                              className="w-12 h-12 object-cover rounded-md"
                            />
                          ) : (
                            <div className="w-10 h-10 bg-primary-100 rounded-md flex items-center justify-center">
                              <FileText className="w-5 h-5 text-primary-600" />
                            </div>
                          )}
                          <span className="truncate max-w-[100px] text-gray-700 dark:text-slate-300">
                            {file.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFile(index)}
                            className="text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  {/* File attach */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-2 text-gray-500 hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400 transition-colors"
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>

                  {/* Text input */}
                  <div className="flex-1">
                    <Input
                      placeholder="Type a message..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="border-0 bg-gray-100 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-700 rounded-full"
                    />
                  </div>

                  {/* Emoji toggle */}
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-2 text-gray-500 hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400 transition-colors"
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  {/* Send */}
                  <Button
                    type="submit"
                    disabled={!message.trim() && selectedFiles.length === 0}
                    loading={sendMessageMutation.isLoading}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <MessageSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-slate-100 mb-2">
                  Select a conversation
                </h3>
                <p className="text-gray-600 dark:text-slate-400 mb-4">
                  Choose a conversation from the sidebar to start messaging.
                </p>
                <Button onClick={() => setShowNewChatModal(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Start New Chat
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* New Chat Modal */}
        <Modal
          isOpen={showNewChatModal}
          onClose={() => {
            setShowNewChatModal(false);
            setNewChatUser("");
          }}
          title="Start New Conversation"
          size="md"
        >
          <div className="space-y-4">
            <Input
              placeholder="Search users..."
              icon={<Search className="w-4 h-4" />}
              value={newChatUser}
              onChange={(e) => setNewChatUser(e.target.value)}
            />

            {usersLoading && newChatUser.length > 2 && (
              <div className="flex justify-center py-4">
                <LoadingSpinner />
              </div>
            )}

            {searchUsers.length > 0 && (
              <div className="max-h-60 overflow-y-auto space-y-2">
                {searchUsers
                  .filter((searchUser) => searchUser._id !== user._id)
                  .map((searchUser) => (
                    <button
                      key={searchUser._id}
                      onClick={() => handleCreateChat(searchUser._id)}
                      className="w-full p-3 text-left hover:bg-gray-50 rounded-lg transition-colors"
                      disabled={createChatMutation.isLoading}
                    >
                      <div className="flex items-center">
                        <img
                          src={
                            searchUser.profilePicture ||
                            `https://ui-avatars.com/api/?name=${searchUser.name}&background=667eea&color=fff`
                          }
                          alt={searchUser.name}
                          className="w-10 h-10 rounded-full object-cover mr-3"
                        />
                        <div>
                          <p className="font-medium text-gray-900">{searchUser.name}</p>
                          {searchUser.company && (
                            <p className="text-sm text-gray-600">{searchUser.company}</p>
                          )}
                          <p className="text-xs text-gray-500 capitalize">
                            {searchUser.userType}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            )}

            {newChatUser.length > 2 && !usersLoading && searchUsers.length === 0 && (
              <div className="text-center py-8">
                <p className="text-gray-500">No users found</p>
              </div>
            )}

            {newChatUser.length <= 2 && (
              <div className="text-center py-8">
                <p className="text-gray-500">Type at least 3 characters to search</p>
              </div>
            )}
          </div>
        </Modal>
        {/* Bulk Delete Modal */}
        <Modal
          isOpen={showBulkDeleteModal}
          onClose={() => setShowBulkDeleteModal(false)}
          title="Delete Messages"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-gray-600 dark:text-slate-300">
              Are you sure you want to delete {selectedMessages.size} selected message(s)?
            </p>
            <div className="flex flex-col gap-2 pt-2">
              {canDeleteForEveryone && (
                <Button 
                  variant="outline" 
                  onClick={() => handleBulkDelete('everyone')}
                  loading={deleteMessageMutation.isLoading}
                  className="w-full justify-center text-red-600 border-red-200 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-900/30"
                >
                  Delete for Everyone
                </Button>
              )}
              <Button 
                variant="outline" 
                onClick={() => handleBulkDelete('me')}
                loading={deleteMessageMutation.isLoading}
                className="w-full justify-center"
              >
                Delete for Me
              </Button>
            </div>
          </div>
        </Modal>

      </div>
    </div>
  );
};

export default ChatPage;
