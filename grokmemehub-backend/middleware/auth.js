// middleware/auth.js

const jwt = require('jsonwebtoken');

// Middleware function to verify the JWT
const protect = (req, res, next) => {
    // 1. Check for the token in the headers
    let token;
    // The token is usually sent as 'Bearer [TOKEN]'
    const authHeader = req.headers.authorization; 

    if (authHeader && authHeader.startsWith('Bearer')) {
        // Extract the token part
        token = authHeader.split(' ')[1]; 
    }

    // 2. Check if token exists
    if (!token) {
        // 401 Unauthorized
        return res.status(401).json({ 
            message: 'Not authorized, no token provided' 
        });
    }

    try {
        // 3. Verify the token using the secret key
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // 4. Attach the user's ID to the request object
        // This allows protected routes to know which user is making the request.
        req.userId = decoded.id; 
        req.username = decoded.username; 

        // 5. Proceed to the next middleware or route handler
        next(); 

    } catch (error) {
        console.error('JWT Verification Error:', error.message);
        // 403 Forbidden (Token is invalid or expired)
        return res.status(403).json({ 
            message: 'Not authorized, token failed or expired' 
        });
    }
};

module.exports = protect;