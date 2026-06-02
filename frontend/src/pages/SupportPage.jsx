import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "react-query";
import {
  LifeBuoy,
  Plus,
  X,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle,
  AlertCircle,
  XCircle,
  Loader,
} from "lucide-react";
import { api } from "../services/api";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import toast from "react-hot-toast";

const STATUS_CONFIG = {
  open: { label: "Open", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300", icon: Clock },
  in_progress: { label: "In Progress", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300", icon: Loader },
  resolved: { label: "Resolved", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300", icon: CheckCircle },
  closed: { label: "Closed", color: "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-400", icon: XCircle },
};

const PRIORITY_CONFIG = {
  low: { label: "Low", color: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300" },
  medium: { label: "Medium", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
  high: { label: "High", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
  urgent: { label: "Urgent", color: "bg-rose-200 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 font-bold" },
};

const CATEGORIES = [
  { value: "bug", label: "🐛 Bug / Error" },
  { value: "account", label: "👤 Account Issue" },
  { value: "billing", label: "💳 Billing" },
  { value: "feature_request", label: "💡 Feature Request" },
  { value: "other", label: "📋 Other" },
];

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const SupportPage = () => {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [expandedTicket, setExpandedTicket] = useState(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "other",
    priority: "medium",
  });

  const { data: tickets = [], isLoading } = useQuery(
    "myTickets",
    () => api.tickets.getMyTickets().then((r) => r.data),
    { refetchOnWindowFocus: false }
  );

  const createMutation = useMutation((data) => api.tickets.create(data), {
    onSuccess: () => {
      queryClient.invalidateQueries("myTickets");
      toast.success("Ticket submitted! We'll get back to you soon.");
      setShowForm(false);
      setForm({ title: "", description: "", category: "other", priority: "medium" });
    },
    onError: (err) => toast.error(err.response?.data?.message || "Failed to submit ticket"),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      return toast.error("Title and description are required");
    }
    createMutation.mutate(form);
  };

  const formatDate = (d) =>
    new Date(d).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 pt-20 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-600 flex items-center justify-center">
                <LifeBuoy className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Support Center</h1>
                <p className="text-sm text-gray-500 dark:text-slate-400">Submit and track your support tickets</p>
              </div>
            </div>
            <Button onClick={() => setShowForm(true)} className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              New Ticket
            </Button>
          </div>
        </motion.div>

        {/* New Ticket Form */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 mb-6"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Submit a Support Ticket</h2>
                <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-200">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Title *</label>
                  <Input
                    placeholder="Brief summary of your issue"
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    maxLength={150}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Priority</label>
                    <select
                      value={form.priority}
                      onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
                      className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                    >
                      {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">Description *</label>
                  <textarea
                    placeholder="Please describe your issue in detail. Include any steps to reproduce if it's a bug."
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    rows={5}
                    maxLength={2000}
                    className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                  />
                  <p className="text-xs text-gray-400 mt-1 text-right">{form.description.length}/2000</p>
                </div>
                <div className="flex gap-3 pt-2">
                  <Button type="submit" loading={createMutation.isLoading}>
                    Submit Ticket
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tickets List */}
        <div className="space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : tickets.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-16 bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700"
            >
              <LifeBuoy className="w-12 h-12 mx-auto text-gray-300 dark:text-slate-600 mb-4" />
              <h3 className="text-lg font-medium text-gray-600 dark:text-slate-400">No support tickets yet</h3>
              <p className="text-sm text-gray-400 dark:text-slate-500 mt-1 mb-6">Have an issue? We're here to help.</p>
              <Button onClick={() => setShowForm(true)} variant="outline" className="flex items-center gap-2 mx-auto">
                <Plus className="w-4 h-4" />
                Submit your first ticket
              </Button>
            </motion.div>
          ) : (
            tickets.map((ticket, i) => {
              const status = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open;
              const priority = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.medium;
              const StatusIcon = status.icon;
              const isExpanded = expandedTicket === ticket._id;

              return (
                <motion.div
                  key={ticket._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 overflow-hidden shadow-sm"
                >
                  <button
                    className="w-full p-5 text-left flex items-start gap-4 hover:bg-gray-50 dark:hover:bg-slate-800/80 transition-colors"
                    onClick={() => setExpandedTicket(isExpanded ? null : ticket._id)}
                  >
                    <StatusIcon className={`w-5 h-5 mt-0.5 flex-shrink-0 ${
                      ticket.status === "resolved" ? "text-green-500" :
                      ticket.status === "in_progress" ? "text-yellow-500" :
                      ticket.status === "closed" ? "text-gray-400" : "text-blue-500"
                    }`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white truncate">{ticket.title}</h3>
                        <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${status.color}`}>
                          {status.label}
                        </span>
                        <span className={`px-2 py-0.5 text-xs rounded-full ${priority.color}`}>
                          {priority.label}
                        </span>
                        {ticket.adminReply && (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                            Reply received
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                        {ticket.category.replace("_", " ")} • Submitted {formatDate(ticket.createdAt)}
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    )}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-5 border-t border-gray-100 dark:border-slate-700 pt-4 space-y-4">
                          <div>
                            <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-2">Your Message</p>
                            <p className="text-sm text-gray-700 dark:text-slate-300 whitespace-pre-wrap">{ticket.description}</p>
                          </div>
                          {ticket.adminReply && (
                            <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-800 rounded-xl p-4">
                              <p className="text-xs font-medium text-primary-700 dark:text-primary-300 uppercase tracking-wider mb-2">
                                Reply from Support Team
                              </p>
                              <p className="text-sm text-gray-700 dark:text-slate-200 whitespace-pre-wrap">{ticket.adminReply}</p>
                            </div>
                          )}
                          {ticket.resolvedAt && (
                            <p className="text-xs text-gray-400 dark:text-slate-500">
                              {ticket.status === "resolved" ? "Resolved" : "Closed"} on {formatDate(ticket.resolvedAt)}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default SupportPage;
