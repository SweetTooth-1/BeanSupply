const crypto = require("crypto");

let resendClient;

async function getResendClient() {
    if (!process.env.RESEND_API_KEY) {
        throw new Error("RESEND_API_KEY is missing.");
    }

    if (!resendClient) {
        const { Resend } = await import("resend");
        resendClient = new Resend(process.env.RESEND_API_KEY);
    }

    return resendClient;
}

function createVerificationUrl(token) {
    const baseUrl = process.env.APP_BASE_URL;

    if (!baseUrl) {
        throw new Error("APP_BASE_URL is missing.");
    }

    const url = new URL("/verify-email", baseUrl);
    url.searchParams.set("token", token);

    return url.toString();
}

async function sendVerificationEmail({ to, token }) {
    if (!to || !token) {
        throw new Error("Recipient and verification token are required.");
    }

    if (!/^[a-f0-9]{64}$/i.test(token)) {
        throw new Error("Invalid verification token.");
    }

    const from = process.env.RESEND_FROM_EMAIL;

    if (!from) {
        throw new Error("RESEND_FROM_EMAIL is missing.");
    }

    const isProduction = process.env.NODE_ENV === "production";

    // Development sends to Resend's test recipient.
    // Production sends to the actual customer.
    const recipient = isProduction
        ? to
        : (process.env.RESEND_TEST_TO || to);

    const verificationUrl = createVerificationUrl(token);
    const resend = await getResendClient();

    const idempotencyKey = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    const { data, error } = await resend.emails.send(
        {
            from,
            to: [recipient],
            subject: "Verify your BeanSupply account",

            text: `
Welcome to BeanSupply!

Please verify your email address by opening this link:

${verificationUrl}

This link expires in 24 hours.

If you did not create this account, you can ignore this email.
            `,

            html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Verify your BeanSupply account</title>
</head>
<body style="margin:0; padding:30px 16px; background:#f5f7f3; font-family:Arial,sans-serif; color:#35483a;">
    <div style="max-width:520px; margin:0 auto; padding:36px; background:#ffffff; border:1px solid #e3e9df; border-radius:12px;">

        <h1 style="color:#294b35; margin-top:0;">
            BeanSupply
        </h1>

        <h2 style="color:#263d2d;">
            Welcome aboard!
        </h2>

        <p style="line-height:1.7; color:#667568;">
            Thank you for creating your BeanSupply wholesale account.
            One last step before you get started: verify your email address.
        </p>

        <a
            href="${verificationUrl}"
            style="display:inline-block; margin:20px 0; padding:14px 24px; background:#294b35; color:#ffffff; text-decoration:none; border-radius:7px; font-weight:600;"
        >
            Verify email address
        </a>

        <p style="font-size:13px; line-height:1.6; color:#899188;">
            This verification link expires in 24 hours.
        </p>

        <p style="font-size:13px; line-height:1.6; color:#899188;">
            If you did not create this account, you can ignore this email.
        </p>

        <hr style="border:none; border-top:1px solid #e3e9df; margin:26px 0;">

        <p style="font-size:12px; color:#899188;">
            Designed & developed by Sweet_tooth
        </p>
    </div>
</body>
</html>
            `
        },
        {
            idempotencyKey
        }
    );

    if (error) {
        console.error("Resend email error:", {
            name: error.name,
            message: error.message
        });

        throw new Error("Could not send the verification email.");
    }

    return {
        emailId: data?.id
    };
}

async function sendPasswordResetEmail({ to, token }) {
    if (!to || !token) {
        throw new Error("Recipient and reset token are required.");
    }

    if (!/^[a-f0-9]{64}$/i.test(token)) {
        throw new Error("Invalid password reset token.");
    }

    const from = process.env.RESEND_FROM_EMAIL;
    const baseUrl = process.env.APP_BASE_URL;

    if (!from || !baseUrl) {
        throw new Error("Email configuration is incomplete.");
    }

    const isProduction = process.env.NODE_ENV === "production";

    const recipient = isProduction
        ? to
        : (process.env.RESEND_TEST_TO || to);

    const resetUrl = new URL("/reset-password", baseUrl);
    resetUrl.searchParams.set("token", token);

    const resend = await getResendClient();

    const idempotencyKey = crypto
        .createHash("sha256")
        .update(`password-reset:${token}`)
        .digest("hex");

    const { data, error } = await resend.emails.send(
        {
            from,
            to: [recipient],
            subject: "Reset your BeanSupply password",

            text: `
We received a request to reset your BeanSupply password.

Open this link to choose a new password:

${resetUrl.toString()}

This link expires in 30 minutes.

If you did not request a password reset, you can ignore this email.
            `,

            html: `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset your BeanSupply password</title>
</head>
<body style="margin:0; padding:30px 16px; background:#f5f7f3; font-family:Arial,sans-serif; color:#35483a;">
    <div style="max-width:520px; margin:0 auto; padding:36px; background:#ffffff; border:1px solid #e3e9df; border-radius:12px;">

        <h1 style="color:#294b35; margin-top:0;">
            BeanSupply
        </h1>

        <h2 style="color:#263d2d;">
            Password reset requested
        </h2>

        <p style="line-height:1.7; color:#667568;">
            We received a request to reset your BeanSupply account password.
            Click below to choose a new password.
        </p>

        <a
            href="${resetUrl.toString()}"
            style="display:inline-block; margin:20px 0; padding:14px 24px; background:#294b35; color:#ffffff; text-decoration:none; border-radius:7px; font-weight:600;"
        >
            Reset my password
        </a>

        <p style="font-size:13px; line-height:1.6; color:#899188;">
            This link expires in 30 minutes and can only be used once.
        </p>

        <p style="font-size:13px; line-height:1.6; color:#899188;">
            If you did not request this reset, you can safely ignore this email.
            Your password will remain unchanged.
        </p>

        <hr style="border:none; border-top:1px solid #e3e9df; margin:26px 0;">

        <p style="font-size:12px; color:#899188;">
            Designed & developed by Sweet_tooth
        </p>
    </div>
</body>
</html>
            `
        },
        {
            idempotencyKey
        }
    );

    if (error) {
        console.error("Resend password reset error:", {
            name: error.name,
            message: error.message
        });

        throw new Error("Could not send password reset email.");
    }

    return {
        emailId: data?.id
    };
}

module.exports = {
    sendVerificationEmail,
    sendPasswordResetEmail
};