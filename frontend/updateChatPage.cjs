const fs = require('fs');

let content = fs.readFileSync('src/pages/ChatPage.jsx', 'utf8');

// 1. Add imports
content = content.replace(
  'import toast from "react-hot-toast";',
  'import toast from "react-hot-toast";\nimport EmojiPicker from "emoji-picker-react";\nimport { X, FileText, Image as ImageIcon } from "lucide-react";'
);

// 2. Add state
content = content.replace(
  'const [message, setMessage] = useState("");',
  'const [message, setMessage] = useState("");\n  const [showEmojiPicker, setShowEmojiPicker] = useState(false);\n  const [selectedFiles, setSelectedFiles] = useState([]);'
);

// 3. Add handleFileSelect and removeFile
content = content.replace(
  'const handleSendMessage = (e) => {',
  `const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    
    if (selectedFiles.length + files.length > 5) {
      toast.error("You can only upload up to 5 files per message");
      return;
    }

    const validFiles = files.filter((file) => {
      if (file.size > 10 * 1024 * 1024) {
        toast.error(\`\${file.name} exceeds 10MB limit\`);
        return false;
      }
      return true;
    });

    setSelectedFiles((prev) => [...prev, ...validFiles]);
    // Reset file input
    e.target.value = null;
  };

  const removeFile = (indexToRemove) => {
    setSelectedFiles((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const onEmojiClick = (emojiObject) => {
    setMessage(prevInput => prevInput + emojiObject.emoji);
  };

  const handleSendMessage = (e) => {`
);

// 4. Update handleSendMessage
content = content.replace(
  /const handleSendMessage = \(e\) => {[\s\S]*?};\n/,
  `const handleSendMessage = (e) => {
    e.preventDefault();
    if (message.trim() || selectedFiles.length > 0) {
      if (selectedChat) {
        sendMessageMutation.mutate({ 
          content: message.trim(),
          files: selectedFiles,
          messageType: selectedFiles.length > 0 ? (message.trim() ? "mixed" : "file") : "text"
        });
      }
    }
  };\n`
);

// 5. Clear files on success
content = content.replace(
  'setMessage("");',
  'setMessage("");\n        setSelectedFiles([]);\n        setShowEmojiPicker(false);'
);

// 6. Update Message bubble to render attachments
const messageAttachmentsRenderer = `
                              {msg.attachments && msg.attachments.length > 0 && (
                                <div className="mt-2 space-y-2">
                                  {msg.attachments.map((att, idx) => (
                                    <a
                                      key={idx}
                                      href={att.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center p-2 rounded bg-white/20 hover:bg-white/30 transition-colors text-sm break-all"
                                    >
                                      {att.fileType && att.fileType.startsWith("image/") ? (
                                        <ImageIcon className="w-4 h-4 mr-2 flex-shrink-0" />
                                      ) : (
                                        <FileText className="w-4 h-4 mr-2 flex-shrink-0" />
                                      )}
                                      <span className="truncate">{att.fileName}</span>
                                    </a>
                                  ))}
                                </div>
                              )}`;

content = content.replace(
  /\{\/\* Message Content \*\/\}\n\s*<div\n\s*className=\{\`inline-block max-w-\[70%\] p-3 rounded-2xl \$\{[\s\S]*?<\/div>/g,
  (match) => {
    return match.replace(/<p className="text-sm">\{msg\.content\}<\/p>/, `<p className="text-sm">{msg.content}</p>${messageAttachmentsRenderer}`);
  }
);

// 7. Update input area UI
const inputAreaOld = `<div className="bg-white border-t border-gray-200 p-4">
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center space-x-3"
                >
                  <Button variant="ghost" size="sm" type="button">
                    <Paperclip className="w-4 h-4" />
                  </Button>

                  <div className="flex-1">
                    <Input
                      placeholder="Type a message..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="border-0 bg-gray-100 focus:bg-white"
                    />
                  </div>

                  <Button variant="ghost" size="sm" type="button">
                    <Smile className="w-4 h-4" />
                  </Button>

                  <Button
                    type="submit"
                    disabled={!message.trim()}
                    loading={sendMessageMutation.isLoading}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>`;

const inputAreaNew = `<div className="bg-white border-t border-gray-200 p-4 relative">
                {showEmojiPicker && (
                  <div className="absolute bottom-full right-4 mb-2 z-50">
                    <EmojiPicker onEmojiClick={onEmojiClick} />
                  </div>
                )}
                {selectedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-3">
                    {selectedFiles.map((file, index) => (
                      <div key={index} className="flex items-center bg-gray-100 rounded-lg p-2 text-sm">
                        <FileText className="w-4 h-4 text-gray-500 mr-2" />
                        <span className="truncate max-w-[150px] mr-2">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="text-gray-400 hover:text-red-500"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <form
                  onSubmit={handleSendMessage}
                  className="flex items-center space-x-3"
                >
                  <label className="cursor-pointer text-gray-500 hover:text-gray-700 p-2">
                    <Paperclip className="w-5 h-5" />
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                  </label>

                  <div className="flex-1">
                    <Input
                      placeholder="Type a message..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="border-0 bg-gray-100 focus:bg-white"
                    />
                  </div>

                  <button 
                    type="button"
                    className="text-gray-500 hover:text-gray-700 p-2"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  >
                    <Smile className="w-5 h-5" />
                  </button>

                  <Button
                    type="submit"
                    disabled={!message.trim() && selectedFiles.length === 0}
                    loading={sendMessageMutation.isLoading}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </form>
              </div>`;

content = content.replace(inputAreaOld, inputAreaNew);

fs.writeFileSync('src/pages/ChatPage.jsx', content);
console.log('ChatPage updated');
