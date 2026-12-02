const express = require("express");
const axios = require("axios");
const mongoose = require("mongoose");
const connectDB = require("./db");

const app = express();
const PORT = 3004;
const PEDIDOS_URL = process.env.PEDIDOS_URL || "http://localhost:3002";
const STATUS = ["PREPARANDO", "ENVIADO", "EM_TRANSITO", "ENTREGUE", "CANCELADO"];

app.use(express.json());

const entregaSchema = new mongoose.Schema({
    pedido_id: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    endereco: { type: String, required: true, trim: true },
    status: { type: String, enum: STATUS, default: "PREPARANDO" },
    codigo_rastreio: { type: String, required: true }
});

const Entrega = mongoose.model("Entrega", entregaSchema);

app.post("/entregas", async (req, res) => {
    const { pedido_id, endereco } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(pedido_id) ||
        typeof endereco !== "string" || !endereco.trim()) {
        return res.status(400).json({
            erro: "pedido_id valido e endereco sao obrigatorios"
        });
    }

    try {
        await axios.get(`${PEDIDOS_URL}/pedidos/${pedido_id}`, { timeout: 3000 });
    } catch (erro) {
        if (erro.response?.status === 404) {
            return res.status(404).json({ erro: "Pedido nao encontrado" });
        }

        return res.status(503).json({ erro: "Servico de Pedidos indisponivel" });
    }

    try {
        const id = new mongoose.Types.ObjectId();
        const entrega = await Entrega.create({
            _id: id,
            pedido_id,
            endereco,
            codigo_rastreio: `ENT-${id.toHexString().toUpperCase()}`
        });

        res.status(201).json(entrega);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao cadastrar entrega" });
    }
});

app.get("/entregas", async (req, res) => {
    try {
        res.json(await Entrega.find().sort({ _id: 1 }));
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao listar entregas" });
    }
});

app.get("/entregas/pedido/:pedido_id", async (req, res) => {
    const { pedido_id } = req.params;

    if (!mongoose.isObjectIdOrHexString(pedido_id)) {
        return res.status(400).json({ erro: "ID do pedido invalido" });
    }

    try {
        const entrega = await Entrega.findOne({ pedido_id }).sort({ _id: -1 });

        if (!entrega) {
            return res.status(404).json({ erro: "Entrega nao encontrada" });
        }

        res.json(entrega);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao buscar entrega pelo pedido" });
    }
});

app.get("/entregas/:id", async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({ erro: "ID da entrega invalido" });
    }

    try {
        const entrega = await Entrega.findById(id);

        if (!entrega) {
            return res.status(404).json({ erro: "Entrega nao encontrada" });
        }

        res.json(entrega);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao buscar entrega" });
    }
});

app.put("/entregas/:id/status", async (req, res) => {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(id)) {
        return res.status(400).json({ erro: "ID da entrega invalido" });
    }

    if (!STATUS.includes(status)) {
        return res.status(400).json({ erro: "Status invalido", status_validos: STATUS });
    }

    try {
        const entrega = await Entrega.findByIdAndUpdate(
            id,
            { status },
            { returnDocument: "after", runValidators: true }
        );

        if (!entrega) {
            return res.status(404).json({ erro: "Entrega nao encontrada" });
        }

        res.json(entrega);
    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: "Erro ao atualizar status da entrega" });
    }
});

async function iniciar() {
    await connectDB();

    app.listen(PORT, () => {
        console.log(`Entregas rodando na porta ${PORT}`);
    });
}

iniciar();
