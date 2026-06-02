import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Lightbulb,
  UserCircle,
  Briefcase,
  Copy,
  CheckCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import toast from "react-hot-toast";

const LoginPage = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const { login, loginWithGoogle, loading } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
    setValue,
  } = useForm();

  const onSubmit = async (data) => {
    try {
      const result = await login(data.email, data.password);

      if (result.success) {
        if (result.user && result.user.userType === "admin") {
          navigate("/admin/dashboard");
        } else {
          navigate("/dashboard");
        }
      } else {
        setError("root", { message: result.error });
      }
    } catch (error) {
      console.error("Login error:", error);
      toast.error("An unexpected error occurred");
    }
  };

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const fillTestCredentials = (email, password) => {
    setValue("email", email);
    setValue("password", password);
    toast.success("Test credentials filled!");
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - Login Form */}
      <div className="flex-1 flex flex-col justify-center px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Header */}
            <div className="text-center mb-8">
              <Link
                to="/"
                className="flex items-center justify-center space-x-2 mb-6"
              >
                <div className="w-10 h-10 gradient-bg rounded-lg flex items-center justify-center">
                  <Lightbulb className="w-6 h-6 text-white" />
                </div>
                <span className="text-2xl font-bold gradient-text">
                  InnovateFund
                </span>
              </Link>

              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Welcome back
              </h1>
              <p className="text-gray-600 dark:text-gray-400">
                Sign in to your account to continue your journey
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
              {errors.root && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
                  {errors.root.message}
                </div>
              )}

              <Input
                label="Email address"
                type="email"
                icon={<Mail className="w-4 h-4" />}
                placeholder="Enter your email"
                error={errors.email?.message}
                {...register("email", {
                  required: "Email is required",
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Invalid email address",
                  },
                })}
              />

              <Input
                label="Password"
                type={showPassword ? "text" : "password"}
                icon={<Lock className="w-4 h-4" />}
                placeholder="Enter your password"
                error={errors.password?.message}
                iconPosition="right"
                {...register("password", {
                  required: "Password is required",
                  minLength: {
                    value: 6,
                    message: "Password must be at least 6 characters",
                  },
                })}
              />

              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <input
                    id="remember-me"
                    type="checkbox"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                  <label
                    htmlFor="remember-me"
                    className="ml-2 block text-sm text-gray-900"
                  >
                    Remember me
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-sm text-primary-600 hover:text-primary-500"
                >
                  {showPassword ? (
                    <span className="flex items-center">
                      <EyeOff className="w-4 h-4 mr-1" />
                      Hide
                    </span>
                  ) : (
                    <span className="flex items-center">
                      <Eye className="w-4 h-4 mr-1" />
                      Show
                    </span>
                  )}
                </button>
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                loading={loading}
              >
                Sign in
              </Button>
            </form>

            <div className="mt-6">
              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-gray-500">
                    Or continue with
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full flex items-center justify-center space-x-2"
                size="lg"
                loading={loading}
                onClick={async () => {
                  const result = await loginWithGoogle();
                  if (result.success) {
                    if (result.isNewUser) {
                      navigate("/profile", { state: { isNewUser: true } });
                    } else {
                      navigate("/dashboard");
                    }
                  }
                }}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                <span>Sign in with Google</span>
              </Button>
            </div>

            {/* Footer */}
            <div className="mt-8 text-center text-sm text-gray-600">
              Don't have an account?{" "}
              <Link
                to="/register"
                className="font-medium text-primary-600 hover:text-primary-500"
              >
                Create your account
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side - Hero Image */}
      <div className="hidden lg:block relative w-0 flex-1">
        <div
          className="absolute inset-0 h-full w-full object-cover bg-gradient-to-br from-primary-600 to-secondary-600"
          style={{
            backgroundImage:
              'url("https://images.pexels.com/photos/3183150/pexels-photo-3183150.jpeg?auto=compress&cs=tinysrgb&w=800")',
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary-600/80 to-secondary-600/80" />
        </div>

        <div className="absolute inset-0 flex items-center justify-center text-white p-12">
          <div className="max-w-md text-center">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
            >
              <h2 className="text-4xl font-bold mb-6">
                Innovation Starts Here
              </h2>
              <p className="text-lg opacity-90 leading-relaxed mb-8">
                Join thousands of innovators and investors building the future
                together. Your next breakthrough is just one connection away.
              </p>

              {/* Test Credentials Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="mt-8 p-6 bg-white/10 backdrop-blur-md rounded-xl border border-white/20 shadow-xl text-left"
              >
                <div className="flex items-center gap-2 mb-4">
                  <Lightbulb className="w-5 h-5 text-yellow-300" />
                  <h3 className="text-base font-semibold text-white">
                    Demo Accounts Available
                  </h3>
                </div>

                <div className="space-y-3">
                  {/* Innovator Account */}
                  <div className="flex items-center justify-between p-3 bg-black/20 rounded-lg border border-white/10">
                    <div className="flex items-center gap-3 flex-1">
                      <UserCircle className="w-5 h-5 text-green-300" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-white">
                          Innovator
                        </p>
                        <p className="text-xs text-white/70">
                          alex.innovator@example.com / Innovator123!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        fillTestCredentials("alex.innovator@example.com", "Innovator123!")
                      }
                      className="px-4 py-1.5 text-xs font-semibold bg-green-500 hover:bg-green-600 text-white rounded-md transition-colors shadow-lg"
                    >
                      Use
                    </button>
                  </div>

                  {/* Investor Account */}
                  <div className="flex items-center justify-between p-3 bg-black/20 rounded-lg border border-white/10">
                    <div className="flex items-center gap-3 flex-1">
                      <Briefcase className="w-5 h-5 text-purple-300" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-white">
                          Angel Investor
                        </p>
                        <p className="text-xs text-white/70">
                          elena@example.com / Password123!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        fillTestCredentials("elena@example.com", "Password123!")
                      }
                      className="px-4 py-1.5 text-xs font-semibold bg-purple-500 hover:bg-purple-600 text-white rounded-md transition-colors shadow-lg"
                    >
                      Use
                    </button>
                  </div>

                  {/* Admin Account */}
                  <div className="flex items-center justify-between p-3 bg-black/20 rounded-lg border border-white/10">
                    <div className="flex items-center gap-3 flex-1">
                      <CheckCircle className="w-5 h-5 text-red-400" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-white">
                          Platform Admin
                        </p>
                        <p className="text-xs text-white/70">
                          admin@example.com / 123456
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        fillTestCredentials("admin@example.com", "123456")
                      }
                      className="px-4 py-1.5 text-xs font-semibold bg-red-500 hover:bg-red-600 text-white rounded-md transition-colors shadow-lg"
                    >
                      Use
                    </button>
                  </div>
                </div>

                <p className="text-xs text-white/60 mt-4 text-center">
                  Click "Use" to auto-fill credentials and explore the platform
                </p>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
