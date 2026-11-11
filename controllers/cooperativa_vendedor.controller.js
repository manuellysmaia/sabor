const db = require("../configs/database.js");

const CooperativaVendedorController = {
    /**
     * FUNÇÃO PARA ADICIONAR DE COOPERATIVAS
     * @param {*} req 
     * @param {*} res 
     */
    async adicionar(req, res) {
        try {
            const [id] = await db('cooperativas_vendedores').insert(req.body);
            res.status(201).json({ mensagem: "Vendedor adicionado à cooperativa", id });
        } catch (error) {
            res.status(500).json({ mensagem: "erro ao adicionar vendedor à cooperativa", erro: error.message })
        }
    },
    /**
     * função para listar as cooperativas cadastradas
     * @param {*} req 
     * @param {*} res 
     */
    async listar(req, res) {
        try {
            const result = await db('cooperativas_vendedores')
                .join('cooperativas', 'cooperativas.id_cooperativa', '=', 'cooperativas_vendedores.id_cooperativa')
                .join('vendedores', 'vendedores.id_vendedor', '=', 'cooperativas_vendedores.id_vendedor')
                .select('*');
                res.status(201).json(result);
        } catch (error) {
            res.status(500).json({erro: 'ERRO AO BUSCAR DADOS', mensagem: error.message});
        }
    },

    /**
     * FUNÇÃO PARA REMOVER COOPERATIVA
     * @param {*} req 
     * @param {*} res 
     */
    async remover(req, res) {
        await db('cooperativas_vendedores').where({ id_cooperativa_vendedor: req.params.id_cooperativa_vendedor }).del();
        res.json({ mensagem: "Vendedor removido da cooperativa!" });
    },
};

module.exports = CooperativaVendedorController;