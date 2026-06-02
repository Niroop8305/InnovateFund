import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import {
  Upload,
  X,
  FileText,
  Image,
  Video,
  Plus,
  Lightbulb,
  Target,
  DollarSign,
  Trash2,
  Github,
  Link as LinkIcon,
  ShieldCheck,
  Lock,
  EyeOff,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { api } from "../services/api";

import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import toast from "react-hot-toast";

const EditIdeaPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [files, setFiles] = useState([]); // New files to upload
  const [tags, setTags] = useState([]);
  const [currentTag, setCurrentTag] = useState("");
  const [dragActive, setDragActive] = useState(false);

  // Fetch idea details
  const { data: ideaData, isLoading: isLoadingIdea } = useQuery(
    ["idea", id],
    () => api.ideas.getIdea(id),
    { enabled: !!id }
  );

  const idea = ideaData?.data?.idea;

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    reset,
  } = useForm();

  const isStealthMode = watch("stealthMode");

  // Populate form when data is loaded
  useEffect(() => {
    if (idea) {
      reset({
        title: idea.title,
        description: idea.description,
        category: idea.category,
        stage: idea.stage,
        fundingGoal: idea.fundingGoal,
        githubRepoUrl: idea.githubRepoUrl || "",
        liveDemoUrl: idea.liveDemoUrl || "",
        investorOnly: idea.investorOnly || false,
        stealthMode: idea.stealthMode || false,
        stealthTeaser: idea.stealthTeaser || "",
      });
      if (idea.tags) {
        setTags(idea.tags);
      }
    }
  }, [idea, reset]);

  const categories = [
    "technology",
    "healthcare",
    "finance",
    "education",
    "environment",
    "social",
    "consumer",
    "enterprise",
  ];

  const stages = ["idea", "prototype", "mvp", "beta", "launched"];

  // Edit idea mutation
  const editIdeaMutation = useMutation(
    (data) => api.ideas.editIdea(id, data),
    {
      onSuccess: async (response) => {
        // Upload files if any
        if (files.length > 0) {
          try {
            await api.ideas.uploadFiles(id, files);
          } catch (error) {
            console.error("File upload error:", error);
            toast.error("Idea updated but file upload failed");
          }
        }

        toast.success("Idea updated successfully!");
        queryClient.invalidateQueries(["idea", id]);
        queryClient.invalidateQueries(["profile"]);
        navigate(`/ideas/${id}`);
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to update idea");
      },
    }
  );

  // Delete idea mutation
  const deleteIdeaMutation = useMutation(
    () => api.ideas.deleteIdea(id),
    {
      onSuccess: () => {
        toast.success("Idea deleted successfully!");
        queryClient.removeQueries(["profile"]);
        queryClient.removeQueries(["ideas"]);
        navigate("/profile");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to delete idea");
      },
    }
  );

  // Delete attachment mutation
  const deleteAttachmentMutation = useMutation(
    (attachmentId) => api.ideas.deleteAttachment(id, attachmentId),
    {
      onSuccess: () => {
        toast.success("Attachment deleted!");
        queryClient.invalidateQueries(["idea", id]);
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to delete attachment");
      },
    }
  );

  const onSubmit = (data) => {
    const ideaData = {
      ...data,
      tags,
      fundingGoal: parseFloat(data.fundingGoal),
    };
    editIdeaMutation.mutate(ideaData);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFiles = (fileList) => {
    const MAX_FILES = 5;
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    const existingFileCount = idea?.attachments?.length || 0;

    const validFiles = [];
    let hasSizeError = false;
    let hasCountError = false;

    Array.from(fileList).forEach((file) => {
      if (existingFileCount + files.length + validFiles.length >= MAX_FILES) {
        hasCountError = true;
        return;
      }
      if (file.size > MAX_SIZE) {
        hasSizeError = true;
        return;
      }
      validFiles.push(file);
    });

    if (hasCountError) {
      toast.error(`You can only have a maximum of ${MAX_FILES} files attached.`);
    }
    if (hasSizeError) {
      toast.error("Some files exceed the 10MB size limit and were not added.");
    }

    if (validFiles.length > 0) {
      setFiles((prev) => [...prev, ...validFiles]);
    }
  };

  const removeFile = (index) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const addTag = () => {
    if (
      currentTag.trim() &&
      !tags.includes(currentTag.trim()) &&
      tags.length < 10
    ) {
      setTags((prev) => [...prev, currentTag.trim()]);
      setCurrentTag("");
    }
  };

  const removeTag = (tagToRemove) => {
    setTags((prev) => prev.filter((tag) => tag !== tagToRemove));
  };

  const getFileIcon = (file) => {
    if (file.type?.startsWith("image/")) return <Image className="w-4 h-4" />;
    if (file.type?.startsWith("video/")) return <Video className="w-4 h-4" />;
    return <FileText className="w-4 h-4" />;
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  if (isLoadingIdea) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!idea) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Idea Not Found</h2>
          <p className="text-gray-600">The idea you're trying to edit doesn't exist.</p>
        </div>
      </div>
    );
  }

  if (user?.userType !== "innovator" || idea.creator?._id !== user?._id) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Access Denied
          </h2>
          <p className="text-gray-600">You are not authorized to edit this idea.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-20">
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center justify-center w-16 h-16 bg-primary-100 rounded-full mb-4"
            >
              <Lightbulb className="w-8 h-8 text-primary-600" />
            </motion.div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Edit Your Idea
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Update your idea details and add new file attachments.
            </p>
          </div>

          {/* Form */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-8"
          >
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
              {/* Basic Information */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <Target className="w-5 h-5 mr-2 text-primary-600" />
                  Basic Information
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="md:col-span-2">
                    <Input
                      label="Idea Title"
                      placeholder="Enter a compelling title for your idea"
                      error={errors.title?.message}
                      {...register("title", {
                        required: "Title is required",
                        minLength: {
                          value: 5,
                          message: "Title must be at least 5 characters",
                        },
                        maxLength: {
                          value: 200,
                          message: "Title must be less than 200 characters",
                        },
                      })}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <select
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      {...register("category", {
                        required: "Category is required",
                      })}
                    >
                      <option value="">Select a category</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category.charAt(0).toUpperCase() + category.slice(1)}
                        </option>
                      ))}
                    </select>
                    {errors.category && (
                      <p className="text-sm text-red-600 mt-1">
                        {errors.category.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Development Stage
                    </label>
                    <select
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                      {...register("stage", { required: "Stage is required" })}
                    >
                      <option value="">Select current stage</option>
                      {stages.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage.charAt(0).toUpperCase() + stage.slice(1)}
                        </option>
                      ))}
                    </select>
                    {errors.stage && (
                      <p className="text-sm text-red-600 mt-1">
                        {errors.stage.message}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Detailed Description
                </label>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                  rows={6}
                  placeholder="Describe your idea in detail. What problem does it solve? How does it work? What makes it unique?"
                  {...register("description", {
                    required: "Description is required",
                    minLength: {
                      value: 20,
                      message: "Description must be at least 20 characters",
                    },
                    maxLength: {
                      value: 2000,
                      message: "Description must be less than 2000 characters",
                    },
                  })}
                />
                {errors.description && (
                  <p className="text-sm text-red-600 mt-1">
                    {errors.description.message}
                  </p>
                )}
                <p className="text-sm text-gray-500 mt-1">
                  {watch("description")?.length || 0}/2000 characters
                </p>
              </div>

              {/* Funding Goal */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <DollarSign className="w-5 h-5 mr-2 text-primary-600" />
                  Funding Information
                </h2>

                <div className="max-w-md">
                  <Input
                    label="Funding Goal ($)"
                    type="number"
                    min="1000"
                    step="1000"
                    placeholder="Enter your funding target"
                    error={errors.fundingGoal?.message}
                    {...register("fundingGoal", {
                      required: "Funding goal is required",
                      min: {
                        value: 1000,
                        message: "Minimum funding goal is $1,000",
                      },
                    })}
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    Minimum funding goal is $1,000
                  </p>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tags (Optional)
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {tags.map((tag, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-primary-100 text-primary-800"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="ml-2 text-primary-600 hover:text-primary-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex space-x-2">
                  <Input
                    placeholder="Add a tag"
                    value={currentTag}
                    onChange={(e) => setCurrentTag(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addTag}
                    disabled={!currentTag.trim() || tags.length >= 10}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  Add up to 10 tags to help investors find your idea
                </p>
              </div>

              {/* Links Section */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <LinkIcon className="w-5 h-5 mr-2 text-primary-600" />
                  Project Links (Optional)
                </h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Input
                      label="GitHub Repository URL"
                      placeholder="https://github.com/username/repo"
                      error={errors.githubRepoUrl?.message}
                      {...register("githubRepoUrl", {
                        pattern: {
                          value: /^https?:\/\/(www\.)?github\.com\/[\w-]+\/[\w.-]+$/,
                          message: "Please enter a valid GitHub repository URL"
                        }
                      })}
                    />
                    <p className="text-xs text-gray-500 mt-1 flex items-center mt-1">
                      <Github className="w-3 h-3 mr-1" /> Public repos only. We'll automatically fetch stars and language.
                    </p>
                  </div>

                  <div>
                    <Input
                      label="Live Demo URL"
                      placeholder="https://my-awesome-project.com"
                      error={errors.liveDemoUrl?.message}
                      {...register("liveDemoUrl", {
                        pattern: {
                          value: /^https?:\/\/.+/,
                          message: "Please enter a valid URL (including http/https)"
                        }
                      })}
                    />
                    <p className="text-xs text-gray-500 mt-1 mt-1">
                      Link to your deployed prototype, MVP, or landing page.
                    </p>
                  </div>
                </div>
              </div>

              {/* Visibility & Security */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <ShieldCheck className="w-5 h-5 mr-2 text-primary-600" />
                  Visibility & Security
                </h2>
                
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 space-y-4">
                  <label className="flex items-start space-x-3 cursor-pointer">
                    <div className="flex items-center h-6">
                      <input
                        type="checkbox"
                        {...register("investorOnly")}
                        className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                      />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center">
                        <span className="font-medium text-gray-900">Investor-Only Visibility</span>
                        <Lock className="w-4 h-4 ml-2 text-gray-500" />
                      </div>
                      <p className="text-sm text-gray-500 mt-1">
                        Hide this idea from other innovators. It will only be visible to registered investors on the platform. Recommended to prevent competitor copying.
                      </p>
                    </div>
                  </label>

                  <div className="border-t border-gray-200 pt-4">
                    <label className="flex items-start space-x-3 cursor-pointer">
                      <div className="flex items-center h-6">
                        <input
                          type="checkbox"
                          {...register("stealthMode")}
                          className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
                        />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center">
                          <span className="font-medium text-gray-900">Stealth Mode (Maximum Security)</span>
                          <EyeOff className="w-4 h-4 ml-2 text-gray-500" />
                        </div>
                        <p className="text-sm text-gray-500 mt-1">
                          Completely hide your idea's details. Investors must explicitly request access, and you must approve them manually.
                        </p>
                      </div>
                    </label>
                  </div>
                  
                  {isStealthMode && (
                    <div className="pt-4 pl-7">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Confidential Teaser
                      </label>
                      <textarea
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                        rows={3}
                        placeholder="e.g. A revolutionary AI healthcare app for remote patient monitoring."
                        {...register("stealthTeaser", {
                          required: isStealthMode ? "Stealth Teaser is required" : false,
                          maxLength: {
                            value: 150,
                            message: "Teaser must be less than 150 characters",
                          },
                        })}
                      />
                      {errors.stealthTeaser && (
                        <p className="text-sm text-red-600 mt-1">
                          {errors.stealthTeaser.message}
                        </p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        {watch("stealthTeaser")?.length || 0}/150 characters. This is the ONLY thing public users will see.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* File Upload */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <Upload className="w-5 h-5 mr-2 text-primary-600" />
                  Attachments
                </h2>

                {/* Existing Attachments */}
                {idea?.attachments && idea.attachments.length > 0 && (
                  <div className="mb-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">Existing Attachments</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {idea.attachments.map((attachment, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          <a
                            href={attachment.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center flex-1 min-w-0 mr-4"
                          >
                            <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center mr-3">
                              <FileText className="w-4 h-4 text-primary-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {attachment.fileName}
                              </p>
                              <p className="text-xs text-gray-500">
                                {attachment.fileType}
                              </p>
                            </div>
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm("Are you sure you want to delete this attachment?")) {
                                deleteAttachmentMutation.mutate(attachment._id);
                              }
                            }}
                            className="text-gray-400 hover:text-red-500 p-2"
                            disabled={deleteAttachmentMutation.isLoading}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(idea?.attachments?.length || 0) < 5 && (
                  <>
                    <p className="text-sm font-medium text-gray-700 mb-2 mt-4">Add New Attachments</p>
                    <div
                      className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                        dragActive
                          ? "border-primary-500 bg-primary-50"
                          : "border-gray-300 hover:border-gray-400"
                      }`}
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                    >
                      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600 mb-2">
                        Drag and drop files here, or{" "}
                        <label className="text-primary-600 hover:text-primary-500 cursor-pointer">
                          browse
                          <input
                            type="file"
                            multiple
                            accept="image/*,video/*,.pdf,.doc,.docx,.ppt,.pptx"
                            onChange={(e) => handleFiles(e.target.files)}
                            className="hidden"
                          />
                        </label>
                      </p>
                      <p className="text-xs text-gray-500">
                        Support for images, videos, PDFs, and documents (max {5 - (idea?.attachments?.length || 0)} new files, 10MB each)
                      </p>
                    </div>

                    {/* File List */}
                    {files.length > 0 && (
                      <div className="mt-4 space-y-2">
                        {files.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                          >
                            <div className="flex items-center">
                              {getFileIcon(file)}
                              <div className="ml-3">
                                <p className="text-sm font-medium text-gray-900">
                                  {file.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {formatFileSize(file.size)}
                                </p>
                              </div>
                            </div>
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
                  </>
                )}
              </div>

              {/* Submit and Delete Buttons */}
              <div className="flex items-center justify-between pt-6 border-t border-gray-200">
                <Button
                  variant="danger"
                  onClick={() => {
                    if (window.confirm("Are you sure you want to delete this idea? This action cannot be undone.")) {
                      deleteIdeaMutation.mutate();
                    }
                  }}
                  loading={deleteIdeaMutation.isLoading}
                  type="button"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Idea
                </Button>
                <div className="flex justify-end space-x-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => navigate(`/ideas/${id}`)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    loading={editIdeaMutation.isLoading}
                    className="min-w-[120px]"
                  >
                    Save Changes
                  </Button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default EditIdeaPage;
