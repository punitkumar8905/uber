const mapService = require('../services/map.service')

module.exports.getSuggestions = async (req, res) => {
    try {
        const input = req.query.input || ''
        if (input.trim().length < 2) {
            return res.status(200).json([])
        }
        const suggestions = await mapService.getSuggestions(input.trim())
        return res.status(200).json(suggestions)
    } catch (error) {
        return res.status(500).json({ message: 'Unable to fetch suggestions' })
    }
}
