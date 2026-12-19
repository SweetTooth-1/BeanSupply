const crypto = require("crypto");

function requireCsrf(req, res, next) {
    const expectedToken = req.session?.csrfToken;
    const suppliedToken = req.get("X-CSRF-Token");

    if (!expectedToken || !suppliedToken) {
        return res.status(403).json({
            message: "Invalid or missing security token."
        });
    }

    const expected = Buffer.from(expectedToken);
    const supplied = Buffer.from(suppliedToken);

    if (
        expected.length !== supplied.length ||
        !crypto.timingSafeEqual(expected, supplied)
    ) {
        return res.status(403).json({
            message: "Invalid or missing security token."
        });
    }

    next();
}

module.exports = { requireCsrf };