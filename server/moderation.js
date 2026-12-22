const messageHistory = new Map();

const MAX_MESSAGES = 5;
const TIME_WINDOW = 10000;
const MAX_LENGTH = 1000;

const blockedPatterns = [
    /https?:\/\/[^\s]+/gi,
    /<script[\s\S]*?>[\s\S]*?<\/script>/gi,
    /javascript:/gi
];

function canSendMessage(userId) {

    const now = Date.now();

    let history = messageHistory.get(userId) || [];

    history = history.filter(
        timestamp => now - timestamp < TIME_WINDOW
    );

    if (history.length >= MAX_MESSAGES) {
        messageHistory.set(userId, history);
        return false;
    }

    history.push(now);

    messageHistory.set(userId, history);

    return true;
}

function moderateMessage(message) {

    if (typeof message !== "string") {
        return {
            allowed: false,
            message: ""
        };
    }

    let cleanMessage = message
        .trim()
        .replace(/\s+/g, " ");

    if (
        cleanMessage.length === 0 ||
        cleanMessage.length > MAX_LENGTH
    ) {
        return {
            allowed: false,
            message: ""
        };
    }

    for (const pattern of blockedPatterns) {

        if (pattern.test(cleanMessage)) {
            return {
                allowed: false,
                message: ""
            };
        }

        pattern.lastIndex = 0;
    }

    return {
        allowed: true,
        message: cleanMessage
    };
}

function removeUserHistory(userId) {
    messageHistory.delete(userId);
}

module.exports = {
    canSendMessage,
    moderateMessage,
    removeUserHistory
};
