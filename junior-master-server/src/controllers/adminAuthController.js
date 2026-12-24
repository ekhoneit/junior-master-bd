const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || process.env.BETTER_AUTH_SECRET || 'juniormaster-jwt-secret-key';
const TOKEN_EXPIRY = '7d';

function generateToken(user) {
    return jwt.sign(
        {
            id: user.id,
            email: user.email,
            role: user.role || 'admin',
            name: user.name || ''
        },
        JWT_SECRET,
        { expiresIn: TOKEN_EXPIRY }
    );
}

// Sign Up Controller (Admin)
exports.signUp = async (req, res) => {
    try {
        const { email, password, name } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email and password required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

        if (user) {
            return res.status(400).json({ success: false, error: 'Email already registered. Please login.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        if (user) {
            user = await prisma.user.update({
                where: { id: user.id },
                data: { name: name || user.name }
            });
            await prisma.account.deleteMany({ where: { userId: user.id, providerId: 'credential' } });
            await prisma.account.create({
                data: { userId: user.id, accountId: user.id, providerId: 'credential', password: hashedPassword }
            });
        } else {
            user = await prisma.user.create({
                data: {
                    email: normalizedEmail,
                    name: name || 'Admin',
                    role: 'admin',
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
        }

        return res.status(201).json({
            success: true,
            message: 'Admin account created successfully',
            data: { user: { id: user.id, email: user.email } }
        });

    } catch (error) {
        console.error('Admin SignUp error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// Login
exports.login = async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, error: 'Email and password required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
            include: { accounts: true }
        });

        if (!user) {
            return res.status(400).json({ success: false, error: 'Invalid email or password' });
        }

        const credAccount = user.accounts?.find(a => a.providerId === 'credential');
        if (!credAccount || !credAccount.password) {
            return res.status(400).json({ success: false, error: 'Invalid login credentials' });
        }

        const isMatch = await bcrypt.compare(password, credAccount.password);
        if (!isMatch) {
            return res.status(400).json({ success: false, error: 'Invalid email or password' });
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
                    role: user.role
                },
                session: {
                    access_token: token,
                    refresh_token: token,
                    user: {
                        id: user.id,
                        email: user.email,
                        user_metadata: {
                            full_name: user.name
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error('Admin login error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// Update Password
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
            return res.status(401).json({ success: false, error: 'Invalid token' });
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

        return res.status(200).json({ success: true, message: 'Password updated successfully' });

    } catch (error) {
        console.error('Admin Update Password error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// Get Current User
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
            return res.status(401).json({ success: false, error: 'Invalid token' });
        }

        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) return res.status(401).json({ success: false, error: 'User not found' });

        return res.status(200).json({
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    role: user.role,
                    user_metadata: { full_name: user.name }
                }
            }
        });

    } catch (error) {
        console.error('Admin Get Current User error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// Refresh Token
exports.refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) return res.status(400).json({ success: false, error: 'Refresh token required' });

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, JWT_SECRET);
        } catch (e) {
            return res.status(401).json({ success: false, error: 'Invalid refresh token' });
        }

        const user = await prisma.user.findUnique({ where: { id: decoded.id } });
        if (!user) return res.status(401).json({ success: false, error: 'User not found' });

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
        console.error('Admin refresh token error:', error);
        return res.status(500).json({ success: false, error: 'Internal server error' });
    }
};

// Logout
exports.logout = async (req, res) => {
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
};
