const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'juniormaster-jwt-secret-key';
const TOKEN_EXPIRY = '7d';

// Generate JWT Token
function generateToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role || 'user',
            name: user.name || ''
        },
        JWT_SECRET,
        { expiresIn: TOKEN_EXPIRY }
    );
}

// ============================================================
// SIGN UP CONTROLLER (Customer) - no email verification / OTP
// ============================================================
exports.signUp = async (req, res) => {
    try {
        const { email, password, phone, fullName } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: 'Email and password are required'
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existing) {
            return res.status(400).json({
                success: false,
                error: 'Email already registered. Please login.'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.user.create({
            data: {
                email: normalizedEmail,
                name: fullName || 'Customer',
                phone: phone || '',
                role: 'user',
                emailVerified: true,
                accounts: {
                    create: {
                        accountId: normalizedEmail,
                        providerId: 'credential',
                        password: hashedPassword
                    }
                }
            }
        });

        // Make sure a Customer record exists for this account
        try {
            const customer = await prisma.customer.findFirst({
                where: { OR: [{ email: normalizedEmail }, ...(user.phone ? [{ phone: user.phone }] : [])] }
            });
            if (!customer) {
                const count = await prisma.customer.count();
                await prisma.customer.create({
                    data: {
                        customerCode: `CUS-${1000 + count + 1}`,
                        fullName: user.name || 'Customer',
                        email: normalizedEmail,
                        phone: user.phone || '',
                        status: true
                    }
                });
            }
        } catch (e) {
            console.warn('Customer sync warning:', e.message);
        }

        // Log the customer in straight away
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    phone: user.phone,
                    role: user.role
                },
                session: {
                    access_token: token,
                    refresh_token: token,
                    user: {
                        id: user.id,
                        email: user.email,
                        emailVerified: true,
                        email_confirmed_at: new Date().toISOString(),
                        user_metadata: {
                            full_name: user.name,
                            phone: user.phone
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error('SignUp error:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};

// ============================================================
// LOGIN CONTROLLER (Email or Phone)
// ============================================================
exports.login = async (req, res) => {
    try {
        const { email, phone, password } = req.body;

        if ((!email && !phone) || !password) {
            return res.status(400).json({
                success: false,
                error: 'Email/Phone and password are required'
            });
        }

        let user;
        if (email) {
            user = await prisma.user.findUnique({
                where: { email: email.toLowerCase().trim() },
                include: { accounts: true }
            });
        } else if (phone) {
            user = await prisma.user.findFirst({
                where: { phone: phone.trim() },
                include: { accounts: true }
            });
        }

        if (!user) {
            return res.status(400).json({
                success: false,
                error: 'Invalid email or password'
            });
        }

        const credAccount = user.accounts?.find(a => a.providerId === 'credential');
        if (!credAccount || !credAccount.password) {
            return res.status(400).json({
                success: false,
                error: 'Invalid login credentials'
            });
        }

        const isMatch = await bcrypt.compare(password, credAccount.password);
        if (!isMatch) {
            return res.status(400).json({
                success: false,
                error: 'Invalid email or password'
            });
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    phone: user.phone,
                    role: user.role
                },
                session: {
                    access_token: token,
                    refresh_token: token,
                    user: {
                        id: user.id,
                        email: user.email,
                        emailVerified: user.emailVerified,
                        email_confirmed_at: user.emailVerified ? new Date().toISOString() : null,
                        user_metadata: {
                            full_name: user.name,
                            phone: user.phone
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};

// ============================================================
// UPDATE PASSWORD
// ============================================================
exports.updatePassword = async (req, res) => {
    try {
        const { newPassword } = req.body;
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        }

        const token = authHeader.split(' ')[1];
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (e) {
            return res.status(401).json({ success: false, error: 'Invalid or expired token' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const account = await prisma.account.findFirst({
            where: { userId: decoded.id, providerId: 'credential' }
        });

        if (account) {
            await prisma.account.update({
                where: { id: account.id },
                data: { password: hashedPassword }
            });
        } else {
            await prisma.account.create({
                data: {
                    userId: decoded.id,
                    accountId: decoded.id,
                    providerId: 'credential',
                    password: hashedPassword
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Password updated successfully'
        });

    } catch (error) {
        console.error('Update password error:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};

// ============================================================
// GET CURRENT USER
// ============================================================
exports.getCurrentUser = async (req, res) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        }

        const token = authHeader.split(' ')[1];
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (e) {
            return res.status(401).json({ success: false, error: 'Invalid or expired token' });
        }

        const user = await prisma.user.findUnique({
            where: { id: decoded.id }
        });

        if (!user) {
            return res.status(401).json({ success: false, error: 'User not found' });
        }

        return res.status(200).json({
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    phone: user.phone,
                    role: user.role,
                    emailVerified: user.emailVerified,
                    email_confirmed_at: user.emailVerified ? (user.updatedAt || new Date()).toISOString() : null,
                    user_metadata: {
                        full_name: user.name,
                        phone: user.phone
                    }
                }
            }
        });

    } catch (error) {
        console.error('Get current user error:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};

// ============================================================
// REFRESH TOKEN
// ============================================================
exports.refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) {
            return res.status(400).json({ success: false, error: 'Refresh token is required' });
        }

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, JWT_SECRET);
        } catch (e) {
            return res.status(401).json({ success: false, error: 'Invalid refresh token' });
        }

        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) {
            return res.status(401).json({ success: false, error: 'User not found' });
        }

        const newToken = generateToken(user);

        return res.status(200).json({
            success: true,
            data: {
                session: {
                    access_token: newToken,
                    refresh_token: newToken
                }
            }
        });

    } catch (error) {
        console.error('Refresh token error:', error);
        return res.status(500).json({
            success: false,
            error: error.message || 'Internal server error'
        });
    }
};

// ============================================================
// LOGOUT
// ============================================================
exports.logout = async (req, res) => {
    return res.status(200).json({
        success: true,
        message: 'Logged out successfully'
    });
};


// Social auth placeholder
exports.socialAuth = async (req, res) => {
    return res.status(400).json({
        success: false,
        error: 'Social login handled client-side'
    });
};
