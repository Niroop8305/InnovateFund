import React, { useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Heart,
  MessageSquare,
  Share2,
  Eye,
  Star,
  IndianRupee,
  Users,
  Calendar,
  Tag,
  ArrowLeft,
  Send,
  UserPlus,
  Edit,
  Github,
  Link as LinkIcon,
  GitFork,
  ExternalLink,
  Code,
  ShieldCheck,
  Lock,
  FileSignature,
  CheckCircle,
  EyeOff,
  BarChart3,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { api } from "../services/api";
import { predictionService } from "../services/predictionService";
// Removed Bot and X icons import; floating button already includes its own icon
import Button from "../components/ui/Button";
import AIFloatingButton from "../components/ui/AIFloatingButton";
import Input from "../components/ui/Input";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import SuccessPredictionCard from "../components/prediction/SuccessPredictionCard";
import Modal from "../components/ui/Modal";
import toast from "react-hot-toast";

const IdeaDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [comment, setComment] = useState("");
  const [investmentAmount, setInvestmentAmount] = useState("");
  const [investmentTerms, setInvestmentTerms] = useState("");
  const [showInvestmentModal, setShowInvestmentModal] = useState(false);
  const [showNDAModal, setShowNDAModal] = useState(false);
  const [hasSignedNDA, setHasSignedNDA] = useState(false);
  const [isInvesting, setIsInvesting] = useState(false);
  const [predictionResult, setPredictionResult] = useState(null);
  const [isPredicting, setIsPredicting] = useState(false);

  const navigate = useNavigate();

  // Helper: Build full context string for AI
  const buildIdeaContext = () => {
    if (!idea) return "";
    let context = `📌 Idea Title: ${idea.title}\n\n`;
    context += `📝 Description: ${idea.description}\n\n`;
    context += `🏷️ Category: ${idea.category}\n`;
    context += `🚀 Stage: ${idea.stage}\n`;
    context += `💰 Funding Goal: ₹${idea.fundingGoal?.toLocaleString()}\n`;
    context += `📊 Current Funding: ₹${idea.currentFunding?.toLocaleString()}\n`;
    context += `⭐ Impact Score: ${idea.impactScore}\n`;
    context += `👍 Likes: ${idea.likes?.length || 0}\n`;
    context += `💬 Comments: ${idea.comments?.length || 0}\n`;
    if (idea.tags && idea.tags.length > 0)
      context += `\n🔖 Tags: ${idea.tags.join(", ")}\n`;
    if (idea.githubRepoUrl)
      context += `\n🐙 GitHub Repo: ${idea.githubRepoUrl}\n`;
    if (idea.liveDemoUrl)
      context += `\n🌐 Live Demo: ${idea.liveDemoUrl}\n`;
    if (idea.attachments && idea.attachments.length > 0)
      context += `\n📎 Attachments: ${idea.attachments
        .map((a) => a.fileName)
        .join(", ")}\n`;
    if (idea.creator) context += `\n👤 Creator: ${idea.creator.name}\n`;

    // Add investment-related context
    if (idea.investments && idea.investments.length > 0) {
      context += `\n💼 Total Investors: ${idea.investments.length}\n`;
    }

    return context;
  };

  // Navigate to AI Assistant page with enhanced context
  const handleOpenAIAssistant = () => {
    if (!idea) {
      toast.error("Please wait for idea details to load");
      return;
    }

    const contextData = {
      ideaContext: buildIdeaContext(),
      ideaId: idea._id,
      ideaTitle: idea.title,
      ideaCategory: idea.category,
      ideaStage: idea.stage,
      userType: user?.userType,
      isCreator: idea.creator?._id === user?._id,
      currentFundingProgress: (
        (idea.currentFunding / idea.fundingGoal) *
        100
      ).toFixed(1),
      suggestedPrompts:
        user?.userType === "investor"
          ? [
              "What are the investment risks for this idea?",
              "Analyze the market potential for this concept",
              "What questions should I ask the founder?",
              "Compare this to similar successful startups",
            ]
          : [
              "How can I improve my pitch?",
              "What are potential challenges I should address?",
              "Suggest ways to attract more investors",
              "Help me validate my market assumptions",
            ],
    };

    navigate("/ai-assistant", { state: contextData });
  };

  // Fetch idea details
  const { data: ideaData, isLoading } = useQuery(
    ["idea", id],
    () => api.ideas.getIdea(id),
    { enabled: !!id }
  );

  const idea = ideaData?.data?.idea;

  // Like idea mutation
  const likeMutation = useMutation(() => api.ideas.likeIdea(id), {
    onSuccess: () => {
      queryClient.invalidateQueries(["idea", id]);
      toast.success("Idea liked!");
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || "Failed to like idea");
    },
  });

  // Add comment mutation
  const commentMutation = useMutation(
    (content) => api.ideas.addComment(id, { content }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["idea", id]);
        setComment("");
        toast.success("Comment added!");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to add comment");
      },
    }
  );

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Collaboration request mutation
  const collaborationMutation = useMutation(
    () => api.ideas.requestCollaboration(id),
    {
      onSuccess: () => {
        toast.success("Collaboration request sent!");
      },
      onError: (error) => {
        toast.error(
          error.response?.data?.message ||
            "Failed to send collaboration request"
        );
      },
    }
  );

  // Access requests query (only for creator)
  const { data: accessRequestsData } = useQuery(
    ["accessRequests", id],
    () => api.ideas.getAccessRequests(id),
    { 
      enabled: !!idea && idea.stealthMode && user && idea.creator?._id === user._id 
    }
  );
  
  const accessRequests = accessRequestsData?.data?.requests || [];

  // Request Access mutation (for investors)
  const requestAccessMutation = useMutation(
    () => api.ideas.requestAccess(id),
    {
      onSuccess: () => {
        toast.success("Access request sent to the creator!");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to request access");
      },
    }
  );

  // Approve Access mutation (for creator)
  const approveAccessMutation = useMutation(
    (userId) => api.ideas.approveAccess(id, userId),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["accessRequests", id]);
        toast.success("Access granted!");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to grant access");
      },
    }
  );

  // Deny Access mutation (for creator)
  const denyAccessMutation = useMutation(
    (userId) => api.ideas.denyAccess(id, userId),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["accessRequests", id]);
        toast.success("Access denied.");
      },
      onError: (error) => {
        toast.error(error.response?.data?.message || "Failed to deny access");
      },
    }
  );

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getStageColor = (stage) => {
    const colors = {
      idea: "bg-gray-100 text-gray-800",
      prototype: "bg-blue-100 text-blue-800",
      mvp: "bg-yellow-100 text-yellow-800",
      beta: "bg-orange-100 text-orange-800",
      launched: "bg-green-100 text-green-800",
    };
    return colors[stage] || "bg-gray-100 text-gray-800";
  };

  const handleLike = () => {
    likeMutation.mutate();
  };

  const handleComment = (e) => {
    e.preventDefault();
    if (comment.trim()) {
      commentMutation.mutate(comment.trim());
    }
  };

  const handleInvestment = async (e) => {
    e.preventDefault();
    if (!investmentAmount || parseFloat(investmentAmount) <= 0) return;

    const res = await loadRazorpayScript();
    if (!res) {
      toast.error("Razorpay SDK failed to load. Are you online?");
      return;
    }

    try {
      setIsInvesting(true);
      // 1. Create order
      const orderResponse = await api.investors.createInvestmentOrder(id, {
        amount: parseFloat(investmentAmount),
      });

      const { orderId, amount, currency } = orderResponse.data;

      // 2. Open Razorpay modal
      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_dummykey',
        amount: amount.toString(),
        currency: currency,
        name: "InnovateFund",
        description: `Investment in ${idea?.title}`,
        order_id: orderId,
        handler: async function (response) {
          try {
            // 3. Verify payment
            await api.investors.verifyInvestment(id, {
              amount: parseFloat(investmentAmount),
              terms: investmentTerms,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            queryClient.invalidateQueries(["idea", id]);
            setShowInvestmentModal(false);
            setInvestmentAmount("");
            setInvestmentTerms("");
            setIsInvesting(false);
            toast.success("Investment made successfully!");
          } catch (verifyError) {
            setIsInvesting(false);
            let errorMsg = verifyError.response?.data?.message || "Payment verification failed";
            if (verifyError.response?.data?.errors?.length > 0) {
              errorMsg = verifyError.response.data.errors.map(e => e.message).join(", ");
            }
            toast.error(errorMsg);
          }
        },
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        theme: {
          color: "#4f46e5",
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();
    } catch (error) {
      setIsInvesting(false);
      let errorMsg = error.response?.data?.message || "Failed to initialize payment";
      if (error.response?.data?.errors?.length > 0) {
        errorMsg = error.response.data.errors.map(e => e.message).join(", ");
      }
      toast.error(errorMsg);
    }
  };

  const handleCollaboration = () => {
    collaborationMutation.mutate();
  };

  const isLiked = idea?.likes?.some((like) => like.user._id === user?._id);
  const fundingProgress = idea
    ? (idea.currentFunding / idea.fundingGoal) * 100
    : 0;

  if (isLoading) {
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
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Idea not found
          </h2>
          <p className="text-gray-600 mb-4">
            The idea you're looking for doesn't exist.
          </p>
          <Link to="/ideas">
            <Button>Back to Ideas</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 pt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Button */}
        <div className="mb-6">
          <Link
            to="/ideas"
            className="inline-flex items-center text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Ideas
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Hero Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              {/* Video/Image */}
              <div className="h-64 bg-gradient-to-br from-primary-100 to-secondary-100 relative">
                {idea.videoUrl ? (
                  <video
                    src={idea.videoUrl}
                    poster={idea.thumbnailUrl}
                    controls
                    className="w-full h-full object-cover"
                  />
                ) : idea.thumbnailUrl ? (
                  <img
                    src={idea.thumbnailUrl}
                    alt={idea.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Star className="w-10 h-10 text-primary-600" />
                      </div>
                      <p className="text-primary-600 font-medium text-lg">
                        {idea.category}
                      </p>
                    </div>
                  </div>
                )}

                {/* Impact Score */}
                <div className="absolute top-4 right-4">
                  <div className="bg-white/90 backdrop-blur-sm rounded-full px-3 py-2 flex items-center">
                    <Star className="w-4 h-4 text-yellow-500 mr-2" />
                    <span className="font-medium">
                      Impact Score: {idea.impactScore}
                    </span>
                  </div>
                </div>
              </div>

              {/* Content */}
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStageColor(
                          idea.stage
                        )}`}
                      >
                        {idea.stage}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                        {idea.category}
                      </span>
                      {idea.investorOnly && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800 border border-purple-200">
                          <Lock className="w-3 h-3 mr-1" />
                          Investor-Only
                        </span>
                      )}
                    </div>
                    <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center">
                      {idea.stealthMode && idea._isRedacted && <Lock className="w-6 h-6 mr-3 text-gray-400" />}
                      {idea.title}
                    </h1>
                    <div className="flex items-center text-sm text-gray-500 space-x-4">
                      <span className="flex items-center">
                        <Eye className="w-4 h-4 mr-1" />
                        {idea.views} views
                      </span>
                      <span className="flex items-center">
                        <Calendar className="w-4 h-4 mr-1" />
                        {new Date(idea.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center space-x-3 mb-6">
                  <Button
                    variant={isLiked ? "primary" : "outline"}
                    onClick={handleLike}
                    loading={likeMutation.isLoading}
                  >
                    <Heart
                      className={`w-4 h-4 mr-2 ${
                        isLiked ? "fill-current" : ""
                      }`}
                    />
                    {idea.likes?.length || 0}
                  </Button>

                  <Button variant="outline">
                    <Share2 className="w-4 h-4 mr-2" />
                    Share
                  </Button>

                  {/* Ask AI moved to floating action button for consistency */}

                  {idea._isRedacted && user?.userType === "investor" && (
                    <Button
                      onClick={() => requestAccessMutation.mutate()}
                      loading={requestAccessMutation.isLoading}
                      className="bg-gray-900 text-white hover:bg-gray-800"
                    >
                      <Lock className="w-4 h-4 mr-2" />
                      Request Access
                    </Button>
                  )}

                  {!idea._isRedacted && user?.userType === "investor" &&
                    idea.creator &&
                    user._id !== idea.creator._id && (
                      <Button onClick={() => setShowInvestmentModal(true)}>
                        <IndianRupee className="w-4 h-4 mr-2" />
                        Invest
                      </Button>
                    )}

                  {!idea._isRedacted && user?.userType === "innovator" &&
                    idea.creator &&
                    user._id !== idea.creator._id && (
                      <Button
                        variant="outline"
                        onClick={handleCollaboration}
                        loading={collaborationMutation.isLoading}
                      >
                        <UserPlus className="w-4 h-4 mr-2" />
                        Collaborate
                      </Button>
                    )}

                  {user?._id === idea.creator?._id && (
                    <Button
                      variant="outline"
                      onClick={() => navigate(`/ideas/${idea._id}/edit`)}
                    >
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Idea
                    </Button>
                  )}
                </div>

                {/* AI Campaign Success Prediction */}
                <div className="mt-6">
                  {!predictionResult ? (
                    <Button
                      variant="outline"
                      onClick={async () => {
                        setIsPredicting(true);
                        try {
                          const response = await predictionService.evaluate({
                            ideaId: idea._id,
                          });
                          setPredictionResult(response.data);
                        } catch (error) {
                          toast.error(
                            error.response?.data?.message ||
                              "Prediction service unavailable"
                          );
                        } finally {
                          setIsPredicting(false);
                        }
                      }}
                      loading={isPredicting}
                    >
                      <BarChart3 className="w-4 h-4 mr-2" />
                      Evaluate Success Probability
                    </Button>
                  ) : (
                    <SuccessPredictionCard result={predictionResult} />
                  )}
                </div>

                {/* Description with Copy Protection / Stealth Redaction */}
                <div 
                  className={`prose max-w-none relative group ${idea._isRedacted ? 'blur-[2px] opacity-70 pointer-events-none' : ''}`}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  {!idea._isRedacted && (
                    <div className="absolute inset-0 z-10 hidden group-hover:flex items-center justify-center bg-white/40 backdrop-blur-[1px] opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none rounded-lg">
                      <div className="bg-gray-900/80 text-white px-4 py-2 rounded-full flex items-center text-sm">
                        <ShieldCheck className="w-4 h-4 mr-2" />
                        Content Protected
                      </div>
                    </div>
                  )}
                  
                  <h3 className="text-lg font-semibold text-gray-900 mb-3 select-none">
                    {idea._isRedacted ? 'Confidential Teaser' : 'Description'}
                  </h3>
                  <p className="text-gray-600 leading-relaxed whitespace-pre-wrap select-none">
                    {idea.description}
                  </p>
                </div>

                {idea._isRedacted && (
                  <div className="mt-4 p-6 bg-gray-50 border border-gray-200 rounded-xl text-center">
                    <EyeOff className="w-8 h-8 text-gray-400 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Idea in Stealth Mode</h3>
                    <p className="text-gray-600 mb-4 max-w-md mx-auto">
                      The creator has hidden the full details of this idea. You must request access to view the complete description, attachments, and links.
                    </p>
                    {user?.userType === "investor" ? (
                      <Button
                        onClick={() => requestAccessMutation.mutate()}
                        loading={requestAccessMutation.isLoading}
                      >
                        <Lock className="w-4 h-4 mr-2" />
                        Request Access to View
                      </Button>
                    ) : (
                      <p className="text-sm font-medium text-red-500">Only investors can request access.</p>
                    )}
                  </div>
                )}


                {/* Creator: Pending Access Requests */}
                {idea.stealthMode && user?._id === idea.creator?._id && accessRequests.length > 0 && (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                      <Lock className="w-5 h-5 mr-2 text-primary-600" />
                      Pending Access Requests ({accessRequests.length})
                    </h3>
                    <div className="space-y-4">
                      {accessRequests.map((request) => (
                        <div key={request._id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between">
                          <div className="flex items-center">
                            <img
                              src={request.user.profilePicture || `https://ui-avatars.com/api/?name=${request.user.name}`}
                              alt={request.user.name}
                              className="w-10 h-10 rounded-full mr-3"
                            />
                            <div>
                              <h4 className="font-medium text-gray-900">{request.user.name}</h4>
                              <p className="text-xs text-gray-500">{request.user.company || "Investor"}</p>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => denyAccessMutation.mutate(request.user._id)}
                              loading={denyAccessMutation.isLoading}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                            >
                              Deny
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => approveAccessMutation.mutate(request.user._id)}
                              loading={approveAccessMutation.isLoading}
                              className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                            >
                              Approve
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags */}
                {idea.tags && idea.tags.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3">
                      Tags
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {idea.tags.map((tag, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-gray-100 text-gray-700"
                        >
                          <Tag className="w-3 h-3 mr-1" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Project Links & Repository */}
                {(idea.githubRepoUrl || idea.liveDemoUrl) && (
                  <div className="mt-8 border-t border-gray-100 pt-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                      <Code className="w-5 h-5 mr-2 text-primary-600" />
                      Project Links & Repository
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {idea.githubRepoUrl && (
                        <div className="bg-gray-50 rounded-xl p-5 border border-gray-200">
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex items-center">
                              <Github className="w-5 h-5 text-gray-700 mr-2" />
                              <h4 className="font-medium text-gray-900">GitHub Repository</h4>
                            </div>
                            <a
                              href={idea.githubRepoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-600 hover:text-primary-700"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          </div>
                          {idea.githubMetrics ? (
                            <div className="flex flex-wrap gap-4 mt-4">
                              <div className="flex items-center text-sm text-gray-600">
                                <Star className="w-4 h-4 mr-1 text-yellow-500 fill-yellow-500" />
                                {idea.githubMetrics.stars}
                              </div>
                              <div className="flex items-center text-sm text-gray-600">
                                <GitFork className="w-4 h-4 mr-1" />
                                {idea.githubMetrics.forks}
                              </div>
                              {idea.githubMetrics.language && (
                                <div className="flex items-center text-sm text-gray-600">
                                  <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mr-1.5"></div>
                                  {idea.githubMetrics.language}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-sm text-gray-500 mt-2">No public metrics available.</p>
                          )}
                        </div>
                      )}

                      {idea.liveDemoUrl && (
                        <div className="bg-gray-50 rounded-xl p-5 border border-gray-200 flex flex-col justify-center items-center text-center">
                          <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
                            <LinkIcon className="w-6 h-6 text-primary-600" />
                          </div>
                          <h4 className="font-medium text-gray-900 mb-1">Live Demo</h4>
                          <p className="text-sm text-gray-600 mb-4">Try out the working prototype</p>
                          <a
                            href={idea.liveDemoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium"
                          >
                            Visit Live Demo
                            <ExternalLink className="w-4 h-4 ml-2" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Attachments (Protected by NDA) */}
                {idea.attachments && idea.attachments.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                      <FileSignature className="w-5 h-5 mr-2 text-primary-600" />
                      Confidential Attachments
                    </h3>
                    
                    {!hasSignedNDA && idea.creator?._id !== user?._id ? (
                      <div className="bg-gray-50 border border-gray-200 rounded-xl p-8 text-center">
                        <Lock className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                        <h4 className="text-lg font-medium text-gray-900 mb-2">Attachments Locked</h4>
                        <p className="text-sm text-gray-500 max-w-md mx-auto mb-6">
                          The innovator has marked these business documents as confidential. You must sign a Non-Disclosure Agreement (NDA) to view them.
                        </p>
                        <Button onClick={() => setShowNDAModal(true)}>
                          Sign NDA to View
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {idea.attachments.map((attachment, index) => (
                          <a
                            key={index}
                            href={attachment.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                          >
                            <div className="w-8 h-8 bg-primary-100 rounded-lg flex items-center justify-center mr-3">
                              <Tag className="w-4 h-4 text-primary-600" />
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
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Comments Section */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Comments ({idea.comments?.length || 0})
              </h3>

              {/* Add Comment */}
              <form onSubmit={handleComment} className="mb-6">
                <div className="flex space-x-3">
                  <img
                    src={
                      user?.profilePicture ||
                      `https://ui-avatars.com/api/?name=${user?.name}&background=667eea&color=fff`
                    }
                    alt={user?.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div className="flex-1">
                    <Input
                      placeholder="Add a comment..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      className="mb-2"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!comment.trim()}
                      loading={commentMutation.isLoading}
                    >
                      <Send className="w-4 h-4 mr-2" />
                      Comment
                    </Button>
                  </div>
                </div>
              </form>

              {/* Comments List */}
              <div className="space-y-4">
                {idea.comments?.map((comment, index) => (
                  <div key={index} className="flex space-x-3">
                    <img
                      src={
                        comment.user?.profilePicture ||
                        `https://ui-avatars.com/api/?name=${comment.user?.name}&background=667eea&color=fff`
                      }
                      alt={comment.user?.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <div className="bg-gray-50 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-900">
                            {comment.user?.name}
                          </span>
                          <span className="text-xs text-gray-500">
                            {new Date(comment.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-700">
                          {comment.content}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {(!idea.comments || idea.comments.length === 0) && (
                  <div className="text-center py-8">
                    <MessageSquare className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                    <p className="text-gray-500">
                      No comments yet. Be the first to comment!
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6 lg:sticky lg:top-24 self-start">
            {/* Funding Progress */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Funding Progress
              </h3>

              <div className="mb-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-2xl font-bold text-gray-900">
                    {formatCurrency(idea.currentFunding)}
                  </span>
                  <span className="text-sm text-gray-500">
                    of {formatCurrency(idea.fundingGoal)}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-primary-600 h-3 rounded-full transition-all"
                    style={{ width: `${Math.min(100, fundingProgress)}%` }}
                  />
                </div>
                <div className="text-sm text-gray-600 mt-2">
                  {Math.round(fundingProgress)}% funded •{" "}
                  {idea.investments?.length || 0} investors
                </div>
              </div>

              {user?.userType === "investor" &&
                user._id !== idea.creator._id && (
                  <Button
                    className="w-full"
                    onClick={() => setShowInvestmentModal(true)}
                  >
                    <IndianRupee className="w-4 h-4 mr-2" />
                    Invest Now
                  </Button>
                )}
            </div>

            {/* Creator Info */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Creator
              </h3>
              {idea.creator ? (
                <>
                  <div className="flex items-center mb-4">
                    <img
                      src={
                        idea.creator.profilePicture ||
                        `https://ui-avatars.com/api/?name=${idea.creator.name}&background=667eea&color=fff`
                      }
                      alt={idea.creator.name}
                      className="w-12 h-12 rounded-full object-cover mr-3"
                    />
                    <div>
                      <h4 className="font-medium text-gray-900">
                        {idea.creator.name}
                      </h4>
                      {idea.creator.company && (
                        <p className="text-sm text-gray-600">
                          {idea.creator.company}
                        </p>
                      )}
                    </div>
                  </div>

                  {idea.creator.bio && (
                    <p className="text-sm text-gray-600 mb-4">
                      {idea.creator.bio}
                    </p>
                  )}

                  <Link to={`/profile/${idea.creator._id}`}>
                    <Button variant="outline" className="w-full">
                      View Profile
                    </Button>
                  </Link>
                </>
              ) : (
                <div className="text-gray-500">
                  Creator information not available.
                </div>
              )}
            </div>

            {/* Collaborators */}
            {idea.collaborators && idea.collaborators.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Collaborators ({idea.collaborators.length})
                </h3>

                <div className="space-y-3">
                  {idea.collaborators.map((collaborator, index) => (
                    <div key={index} className="flex items-center">
                      <img
                        src={
                          collaborator.user?.profilePicture ||
                          `https://ui-avatars.com/api/?name=${collaborator.user?.name}&background=667eea&color=fff`
                        }
                        alt={collaborator.user?.name}
                        className="w-8 h-8 rounded-full object-cover mr-3"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">
                          {collaborator.user?.name}
                        </p>
                        <p className="text-xs text-gray-500">
                          {collaborator.role}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Investments */}
            {idea.investments && idea.investments.length > 0 && (
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  Recent Investments
                </h3>

                <div className="space-y-3">
                  {idea.investments.slice(0, 5).map((investment, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center">
                        <img
                          src={
                            investment.investor?.profilePicture ||
                            `https://ui-avatars.com/api/?name=${investment.investor?.name}&background=667eea&color=fff`
                          }
                          alt={investment.investor?.name}
                          className="w-8 h-8 rounded-full object-cover mr-3"
                        />
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {investment.investor?.name}
                          </p>
                          <p className="text-xs text-gray-500">
                            {new Date(
                              investment.investedAt
                            ).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-medium text-green-600">
                        {formatCurrency(investment.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Investment Modal */}
        <Modal
          isOpen={showInvestmentModal}
          onClose={() => setShowInvestmentModal(false)}
          title="Make Investment"
          size="md"
        >
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-800">
              <strong>Demo Environment:</strong> Payment gateway may be disabled or in Test Mode depending on deployment configuration. Do not enter real card details if this is a test deployment.
            </p>
          </div>
          <form onSubmit={handleInvestment} className="space-y-4">
            <div>
              <Input
                label="Investment Amount (₹)"
                type="number"
                min="100"
                step="100"
                placeholder="Enter amount"
                value={investmentAmount}
                onChange={(e) => setInvestmentAmount(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Investment Terms (Optional)
              </label>
              <textarea
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                rows={3}
                placeholder="Enter any specific terms or conditions..."
                value={investmentTerms}
                onChange={(e) => setInvestmentTerms(e.target.value)}
              />
            </div>

            <div className="flex space-x-3 pt-4">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowInvestmentModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                loading={isInvesting}
                disabled={
                  !investmentAmount || parseFloat(investmentAmount) <= 0
                }
              >
                Invest{" "}
                {investmentAmount &&
                  formatCurrency(parseFloat(investmentAmount))}
              </Button>
            </div>
          </form>
        </Modal>

        {/* NDA Modal */}
        <Modal
          isOpen={showNDAModal}
          onClose={() => setShowNDAModal(false)}
          title="Non-Disclosure Agreement (NDA)"
          size="lg"
        >
          <div className="space-y-4">
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 h-64 overflow-y-auto text-sm text-gray-700 font-mono whitespace-pre-wrap">
              {`NON-DISCLOSURE AGREEMENT

By clicking "I Agree", you ("Recipient") agree to enter into this Non-Disclosure Agreement with the Creator of "${idea.title}".

1. Confidential Information
The Recipient agrees that all business plans, financial models, designs, and proprietary data ("Attachments") provided are strictly confidential.

2. Non-Use and Non-Disclosure
The Recipient agrees not to use any Confidential Information for any purpose except to evaluate a potential investment. The Recipient shall not disclose any Confidential Information to third parties.

3. IP Protection
All intellectual property remains the sole property of the Creator. This agreement is legally binding and is recorded with your User ID (${user?._id}) and IP Address.

Timestamp: ${new Date().toISOString()}
Target Idea Hash: ${idea.certificateHash || "Pending"}
`}
            </div>
            
            <div className="flex space-x-3 pt-4 border-t border-gray-200">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setShowNDAModal(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1"
                onClick={() => {
                  setHasSignedNDA(true);
                  setShowNDAModal(false);
                  toast.success("NDA Signed. Attachments unlocked.");
                }}
              >
                <FileSignature className="w-4 h-4 mr-2" />
                I Agree & Sign NDA
              </Button>
            </div>
          </div>
        </Modal>
      </div>
      {/* Floating Ask AI Button */}
      <AIFloatingButton onClick={handleOpenAIAssistant} />
    </div>
  );
};

export default IdeaDetailPage;
