import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "react-query";
import { 
  Users, 
  Lightbulb, 
  TrendingUp, 
  Trash2, 
  ShieldAlert, 
  Search,
  Activity,
  DollarSign,
  LifeBuoy,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle,
  XCircle,
  Loader,
  Send,
} from "lucide-react";
import { api } from "../services/api";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import LoadingSpinner from "../components/ui/LoadingSpinner";
import toast from "react-hot-toast";

const STATUS_CONFIG = {
  open: { label: "Open", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  in_progress: { label: "In Progress", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300" },
  resolved: { label: "Resolved", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  closed: { label: "Closed", color: "bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-400" },
};

const PRIORITY_CONFIG = {
  low: { label: "Low", color: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300" },
  medium: { label: "Medium", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
  high: { label: "High", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
  urgent: { label: "Urgent", color: "bg-rose-200 text-rose-800 dark:bg-rose-900/30 dark:text-rose-300 font-bold" },
};

const AdminDashboardPage = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedTicket, setExpandedTicket] = useState(null);
  const [ticketFilter, setTicketFilter] = useState("");
  const [replyForm, setReplyForm] = useState({ status: "", adminReply: "", adminNotes: "" });

  // Queries
  const { data: stats, isLoading: statsLoading } = useQuery("adminStats", () => api.admin.getStats().then(res => res.data));
  const { data: users, isLoading: usersLoading } = useQuery("adminUsers", () => api.admin.getUsers().then(res => res.data));
  const { data: ideas, isLoading: ideasLoading } = useQuery("adminIdeas", () => api.admin.getIdeas().then(res => res.data));
  const { data: tickets = [], isLoading: ticketsLoading } = useQuery(
    ["adminTickets", ticketFilter],
    () => api.tickets.getAllTickets(ticketFilter ? { status: ticketFilter } : {}).then(res => res.data),
    { enabled: activeTab === "support" }
  );

  // Mutations
  const deleteUserMutation = useMutation((id) => api.admin.deleteUser(id), {
    onSuccess: () => { queryClient.invalidateQueries("adminUsers"); queryClient.invalidateQueries("adminStats"); toast.success("User deleted successfully"); },
    onError: (err) => toast.error(err.response?.data?.message || "Failed to delete user")
  });

  const deleteIdeaMutation = useMutation((id) => api.admin.deleteIdea(id), {
    onSuccess: () => { queryClient.invalidateQueries("adminIdeas"); queryClient.invalidateQueries("adminStats"); toast.success("Idea deleted successfully"); },
    onError: (err) => toast.error(err.response?.data?.message || "Failed to delete idea")
  });

  const updateTicketMutation = useMutation(
    ({ id, data }) => api.tickets.updateStatus(id, data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries("adminTickets");
        setExpandedTicket(null);
        toast.success("Ticket updated and user notified");
      },
      onError: (err) => toast.error(err.response?.data?.message || "Failed to update ticket"),
    }
  );

  const renderOverview = () => {
    if (statsLoading) return <div className="flex justify-center p-12"><LoadingSpinner size="lg" /></div>;

    const statCards = [
      { title: "Total Users", value: stats?.totalUsers || 0, icon: Users, color: "bg-blue-500" },
      { title: "Innovators", value: stats?.totalInnovators || 0, icon: Lightbulb, color: "bg-indigo-500" },
      { title: "Investors", value: stats?.totalInvestors || 0, icon: TrendingUp, color: "bg-green-500" },
      { title: "Total Ideas", value: stats?.totalIdeas || 0, icon: Activity, color: "bg-orange-500" },
      { title: "Funding Raised", value: `$${(stats?.totalFundingRaised || 0).toLocaleString()}`, icon: DollarSign, color: "bg-emerald-500" },
    ];

    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Platform Overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {statCards.map((card, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 flex items-center"
            >
              <div className={`${card.color} w-12 h-12 rounded-full flex items-center justify-center text-white mr-4`}>
                <card.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 dark:text-slate-400">{card.title}</p>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{card.value}</h3>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  };

  const renderUsers = () => {
    if (usersLoading) return <div className="flex justify-center p-12"><LoadingSpinner size="lg" /></div>;
    const filteredUsers = users?.filter(u => 
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
    ) || [];

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Manage Users</h2>
          <div className="w-64">
            <Input icon={<Search className="w-4 h-4" />} placeholder="Search users..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
            <thead className="bg-gray-50 dark:bg-slate-900">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Role</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Joined</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {filteredUsers.map(user => (
                <tr key={user._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center text-gray-500 font-bold overflow-hidden">
                        {user.profilePicture ? <img src={user.profilePicture} alt="" className="w-full h-full object-cover"/> : user.name.charAt(0)}
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900 dark:text-white">{user.name}</div>
                        <div className="text-sm text-gray-500 dark:text-slate-400">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                      user.userType === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300' :
                      user.userType === 'investor' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                      'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
                    }`}>{user.userType}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-slate-400">{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => { if(window.confirm(`Delete user ${user.name}?`)) deleteUserMutation.mutate(user._id); }}
                      disabled={user.userType === 'admin'}
                      className="text-red-600 hover:text-red-900 dark:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title={user.userType === 'admin' ? "Cannot delete admins" : "Delete User"}>
                      <Trash2 className="w-5 h-5 ml-auto" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderIdeas = () => {
    if (ideasLoading) return <div className="flex justify-center p-12"><LoadingSpinner size="lg" /></div>;
    const filteredIdeas = ideas?.filter(i => i.title.toLowerCase().includes(searchQuery.toLowerCase())) || [];

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Manage Ideas</h2>
          <div className="w-64">
            <Input icon={<Search className="w-4 h-4" />} placeholder="Search ideas..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-slate-700">
            <thead className="bg-gray-50 dark:bg-slate-900">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Creator</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Sector</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {filteredIdeas.map(idea => (
                <tr key={idea._id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50">
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{idea.title}</div>
                    <div className="text-xs text-gray-500 dark:text-slate-400 truncate max-w-xs">{idea.shortDescription}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900 dark:text-white">{idea.creator?.name || 'Unknown'}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-primary-100 text-primary-800 dark:bg-primary-900/30 dark:text-primary-300">{idea.sector}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => { if(window.confirm(`Delete idea "${idea.title}"?`)) deleteIdeaMutation.mutate(idea._id); }}
                      className="text-red-600 hover:text-red-900 dark:text-red-400 transition-colors" title="Delete Idea">
                      <Trash2 className="w-5 h-5 ml-auto" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderSupport = () => {
    if (ticketsLoading) return <div className="flex justify-center p-12"><LoadingSpinner size="lg" /></div>;

    const openCount = tickets.filter(t => t.status === 'open').length;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Support Tickets</h2>
            {openCount > 0 && (
              <p className="text-sm text-orange-600 dark:text-orange-400 mt-0.5">{openCount} ticket{openCount > 1 ? 's' : ''} awaiting response</p>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            {["", "open", "in_progress", "resolved", "closed"].map(s => (
              <button key={s}
                onClick={() => setTicketFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize ${
                  ticketFilter === s
                    ? "bg-primary-600 text-white"
                    : "bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-600"
                }`}
              >
                {s === "" ? "All" : s.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {tickets.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-slate-800 rounded-xl border border-gray-100 dark:border-slate-700">
            <LifeBuoy className="w-10 h-10 mx-auto text-gray-300 dark:text-slate-600 mb-3" />
            <p className="text-gray-500 dark:text-slate-400">No tickets found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => {
              const status = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.open;
              const priority = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.medium;
              const isExpanded = expandedTicket === ticket._id;

              return (
                <div key={ticket._id} className="bg-white dark:bg-slate-800 rounded-xl border border-gray-100 dark:border-slate-700 overflow-hidden shadow-sm">
                  <button
                    className="w-full p-4 text-left flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-slate-800/80 transition-colors"
                    onClick={() => {
                      setExpandedTicket(isExpanded ? null : ticket._id);
                      setReplyForm({ status: ticket.status, adminReply: ticket.adminReply || "", adminNotes: ticket.adminNotes || "" });
                    }}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">{ticket.title}</p>
                        <span className={`px-2 py-0.5 text-xs rounded-full font-medium ${status.color}`}>{status.label}</span>
                        <span className={`px-2 py-0.5 text-xs rounded-full ${priority.color}`}>{priority.label}</span>
                      </div>
                      <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">
                        {ticket.category.replace("_", " ")} • From <strong>{ticket.creator?.name}</strong> ({ticket.creator?.email}) • {new Date(ticket.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" /> : <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />}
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
                            <p className="text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">User's Message</p>
                            <p className="text-sm text-gray-700 dark:text-slate-300 whitespace-pre-wrap">{ticket.description}</p>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">Update Status</label>
                              <select
                                value={replyForm.status}
                                onChange={(e) => setReplyForm(f => ({ ...f, status: e.target.value }))}
                                className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                              >
                                <option value="open">Open</option>
                                <option value="in_progress">In Progress</option>
                                <option value="resolved">Resolved</option>
                                <option value="closed">Closed</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">Private Notes (not sent to user)</label>
                              <textarea
                                value={replyForm.adminNotes}
                                onChange={(e) => setReplyForm(f => ({ ...f, adminNotes: e.target.value }))}
                                rows={2}
                                placeholder="Internal notes..."
                                className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">Reply to User (sent via notification & email)</label>
                            <textarea
                              value={replyForm.adminReply}
                              onChange={(e) => setReplyForm(f => ({ ...f, adminReply: e.target.value }))}
                              rows={3}
                              placeholder="Write your reply here. This will be sent to the user..."
                              className="w-full border border-gray-300 dark:border-slate-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                            />
                          </div>

                          <div className="flex gap-3">
                            <Button
                              loading={updateTicketMutation.isLoading}
                              onClick={() => updateTicketMutation.mutate({ id: ticket._id, data: replyForm })}
                              className="flex items-center gap-2"
                            >
                              <Send className="w-4 h-4" />
                              Send Update & Notify User
                            </Button>
                            <Button variant="outline" onClick={() => setExpandedTicket(null)}>Cancel</Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center text-primary-600 dark:text-primary-400">
            <ShieldAlert className="w-8 h-8 mr-3" />
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Admin Control Panel</h1>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 bg-gray-200/50 dark:bg-slate-800/50 p-1 rounded-lg w-fit mb-8">
          {['overview', 'users', 'ideas', 'support'].map((tab) => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setSearchQuery(""); setExpandedTicket(null); }}
              className={`px-5 py-2.5 rounded-md text-sm font-medium capitalize transition-all flex items-center gap-1.5 ${
                activeTab === tab
                  ? "bg-white dark:bg-slate-700 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-700/50"
              }`}
            >
              {tab === 'support' && <LifeBuoy className="w-3.5 h-3.5" />}
              {tab}
            </button>
          ))}
        </div>

        {/* Content */}
        <motion.div key={activeTab} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.2 }}>
          {activeTab === 'overview' && renderOverview()}
          {activeTab === 'users' && renderUsers()}
          {activeTab === 'ideas' && renderIdeas()}
          {activeTab === 'support' && renderSupport()}
        </motion.div>

      </div>
    </div>
  );
};

export default AdminDashboardPage;
