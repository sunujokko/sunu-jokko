const crypto = require("crypto");
const {
    moderateMessage,
    canSendMessage
} = require("./moderation");

function setupSocket(io) {

    const waitingUsers = [];
    const activeRooms = new Map();
    const userRooms = new Map();

    function removeFromQueue(socket) {
        const index = waitingUsers.indexOf(socket);

        if (index !== -1) {
            waitingUsers.splice(index, 1);
        }
    }

    function endRoom(roomId, leavingSocketId) {
        const room = activeRooms.get(roomId);

        if (!room) return;

        activeRooms.delete(roomId);

        room.users.forEach((userId) => {
            userRooms.delete(userId);

            const userSocket = io.sockets.sockets.get(userId);

            if (userSocket) {
                userSocket.leave(roomId);

                if (userId !== leavingSocketId) {
                    userSocket.emit("partner-left");
                }
            }
        });
    }

    function findPartner(socket) {

        removeFromQueue(socket);

        if (!socket.connected) return;

        if (userRooms.has(socket.id)) return;

        while (waitingUsers.length > 0) {

            const partner = waitingUsers.shift();

            if (
                !partner ||
                !partner.connected ||
                partner.id === socket.id ||
                userRooms.has(partner.id)
            ) {
                continue;
            }

            const roomId = crypto.randomUUID();

            const room = {
                id: roomId,
                users: [socket.id, partner.id]
            };

            activeRooms.set(roomId, room);

            userRooms.set(socket.id, roomId);
            userRooms.set(partner.id, roomId);

            socket.join(roomId);
            partner.join(roomId);

            socket.emit("matched", { room: roomId });
            partner.emit("matched", { room: roomId });

            return;
        }

        waitingUsers.push(socket);
        socket.emit("waiting");
    }

    io.on("connection", (socket) => {

        console.log("Utilisateur connecté :", socket.id);

        socket.on("find-partner", () => {
            findPartner(socket);
        });

        socket.on("cancel-search", () => {
            removeFromQueue(socket);
        });

        socket.on("send-message", (data) => {

            const roomId = userRooms.get(socket.id);

            if (!roomId) return;

            if (
                !data ||
                typeof data.message !== "string"
            ) {
                socket.emit("message-error", {
                    message: "Message invalide."
                });
                return;
            }

            const message = data.message.trim();

            if (!message || message.length > 1000) {
                socket.emit("message-error", {
                    message: "Le message doit contenir entre 1 et 1000 caractères."
                });
                return;
            }

            if (!canSendMessage(socket.id)) {
                socket.emit("message-error", {
                    message: "Attends quelques secondes avant d'envoyer un autre message."
                });
                return;
            }

            const result = moderateMessage(message);

            if (!result.allowed) {
                socket.emit("message-error", {
                    message: "Ce message ne peut pas être envoyé."
                });
                return;
            }

            const room = activeRooms.get(roomId);

            if (!room) return;

            const recipient = room.users.find(
                id => id !== socket.id
            );

            if (!recipient) return;

            io.to(recipient).emit("receive-message", {
                message: result.message
            });

        });

        socket.on("skip-partner", () => {

            const oldRoom = userRooms.get(socket.id);

            if (oldRoom) {
                endRoom(oldRoom, socket.id);
            }

            findPartner(socket);

        });

        socket.on("leave-chat", () => {

            removeFromQueue(socket);

            const roomId = userRooms.get(socket.id);

            if (roomId) {
                endRoom(roomId, socket.id);
            }

            socket.emit("match-ended");

        });

        socket.on("report-user", (data) => {

            const roomId = userRooms.get(socket.id);

            if (!roomId) return;

            const room = activeRooms.get(roomId);

            if (!room) return;

            const reportedUser = room.users.find(
                id => id !== socket.id
            );

            console.log("Signalement reçu :", {
                reporter: socket.id,
                reported: reportedUser,
                reason: String(data?.reason || "Non précisé").slice(0, 200)
            });

            socket.emit("report-received");

        });

        socket.on("disconnect", () => {

            console.log("Utilisateur déconnecté :", socket.id);

            removeFromQueue(socket);

            const roomId = userRooms.get(socket.id);

            if (roomId) {
                endRoom(roomId, socket.id);
            }

        });

    });

}

module.exports = setupSocket;
