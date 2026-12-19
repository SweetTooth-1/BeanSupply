const {
    hash,
    verify,
    Algorithm,
    Version
} = require("@node-rs/argon2");

const passwordOptions = {
    algorithm: Algorithm.Argon2id,
    version: Version.V0x13,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
    outputLen: 32
};

async function hashPassword(password) {
    return hash(password, passwordOptions);
}

async function verifyPassword(passwordHash, password) {
    return verify(passwordHash, password);
}

module.exports = {
    hashPassword,
    verifyPassword
};