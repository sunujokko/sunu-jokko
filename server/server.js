require("dotenv").config();

const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const setupSocket = require("./socket");

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 3000;

// Configuration Express
app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));

// En-têtes de sécurité de base
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
});

// Fichiers du site
app.use(express.static(path.join(__dirname, "..")));

// Page d'accueil
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "index.html"));
});

// Vérification du serveur
app.get("/api/status", (req, res) => {
    res.json({
        name: "Sunu Jokko",
        status: "online",
        service: "Discussion anonyme"
    });
});

// Configuration Socket.IO
const io = new Server(server, {
    cors: {
        origin: process.env.CLIENT_URL || false,
        methods: ["GET", "POST"]
    },
    maxHttpBufferSize: 10 * 1024
});

// Initialisation des connexions
setupSocket(io);

// Démarrage
server.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("       SUNU JOKKO");
    console.log("--------------------------------");
    console.log("Serveur démarré sur le port " + PORT);
    console.log("Adresse locale : http://localhost:" + PORT);
});

// Gestion des erreurs
server.on("error", (error) => {
    console.error("Erreur serveur :", error.message);
});
