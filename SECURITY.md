# Security Policy

## Supported Versions

Currently, the main branch of InnovateFund is actively maintained.

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

Security is a top priority for InnovateFund. We appreciate your efforts to responsibly disclose your findings.

If you discover a security vulnerability within InnovateFund, please send an e-mail to nirooppapani8305@gmail.com. All security vulnerabilities will be promptly addressed.

Please include the following information in your report:
* Type of issue (e.g. buffer overflow, SQL injection, cross-site scripting, etc.)
* Full paths of source file(s) related to the manifestation of the issue
* The location of the affected source code (tag/branch/commit or direct URL)
* Any special configuration required to reproduce the issue
* Step-by-step instructions to reproduce the issue
* Proof-of-concept or exploit code (if possible)
* Impact of the issue, including how an attacker might exploit the issue

We will try to respond to your report within 48 hours.

## Best Practices

* Ensure your `JWT_SECRET` is at least 32 characters long.
* Do not expose your `FIREBASE_SERVICE_ACCOUNT` credentials.
* Always use strong passwords for database connections.
