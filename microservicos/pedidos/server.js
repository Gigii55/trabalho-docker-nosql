const express = require("express");
const axios = require("axios");
const mongoose = require("mongoose");
const connectDB = require("./db");



const app = express();



const PRODUTOS_URL =
    process.env.PRODUTOS_URL || "http://localhost:3001";

const CLIENTES_URL =
    process.env.CLIENTES_URL || "http://localhost:3003";

app.use(express.json());


const pedidoSchema = new mongoose.Schema({
    produto_id: Number,
    cliente_id: Number,
    nome_produto: String,
    preco_unitario: Number,
    quantidade: Number,
    total: Number
});
const Pedido = mongoose.model(
    "Pedido",
    pedidoSchema
);
app.get("/pedidos", async (req, res) => {
    try {
        const resultado = await Pedido.find().sort({ _id: 1 });
        res.json(resultado);
    } catch (erro) {
        console.error(erro);

        res.status(500).json({
            erro: "Erro ao buscar pedidos"
        });
    }
});

app.post("/pedidos", async (req, res) => {
    const { produtoId, clienteId, quantidade } = req.body;

    if (!produtoId || !clienteId || !quantidade || quantidade <= 0) {
        return res.status(400).json({
            erro: "produtoId, clienteId e quantidade válida são obrigatórios"
        });
    }

    try {
        await axios.get(
            `${CLIENTES_URL}/clientes/${clienteId}`,
            {
                timeout: 3000
            }
        );

        const resposta = await axios.get(
            `${PRODUTOS_URL}/produtos/${produtoId}`,
            {
                timeout: 3000
            }
        );

        const produto = resposta.data;
        const total = produto.preco * quantidade;

        const pedido = await Pedido.create({
            produto_id: produto.id,
            cliente_id: clienteId,
            nome_produto: produto.nome,
            preco_unitario: produto.preco,
            quantidade,
            total
        });

        res.status(201).json(pedido);

    } catch (erro) {
        if (
            erro.response?.status === 404 &&
            erro.config?.url?.includes("/clientes/")
        ) {
            return res.status(404).json({
                erro: "Cliente não encontrado"
            });
        }

        if (
            erro.response?.status === 404 &&
            erro.config?.url?.includes("/produtos/")
        ) {
            return res.status(400).json({
                erro: "Produto não encontrado"
            });
        }

        if (
            erro.config?.url?.includes("/clientes/") &&
            (
                erro.code === "ECONNREFUSED" ||
                erro.code === "ECONNABORTED" ||
                erro.code === "ETIMEDOUT"
            )
        ) {
            return res.status(503).json({
                erro: "Serviço de Clientes indisponível"
            });
        }

        if (
            erro.config?.url?.includes("/produtos/") &&
            (
                erro.code === "ECONNREFUSED" ||
                erro.code === "ECONNABORTED" ||
                erro.code === "ETIMEDOUT"
            )
        ) {
            return res.status(503).json({
                erro: "Serviço de Produtos indisponível"
            });
        }

        console.error(erro);

        return res.status(500).json({
            erro: "Erro ao criar pedido"
        });
    }
});
app.get("/pedidos/:id", async (req, res) => {
    try {
        if (!mongoose.isObjectIdOrHexString(req.params.id)) {
            return res.status(400).json({
                erro: "ID do pedido invalido"
            });
        }

        const pedido = await Pedido.findById(
            req.params.id
        );

        if (!pedido) {
            return res.status(404).json({
                erro: "Pedido não encontrado"
            });
        }

        res.json(pedido);
    } catch (erro) {
        res.status(500).json({
            erro: "Erro ao buscar pedido"
        });
    }
});
async function iniciar() {
    try {
        await connectDB();

        app.listen(3002, () => {
            console.log("Pedidos rodando na porta 3002");
        });

    } catch (erro) {
        console.error("Erro ao iniciar o servidor:", erro);
    }
}

iniciar();