import axios from 'axios';
import MarketAnalysis from '../models/MarketAnalysis.js';

const LOGISTICS_LAYER_URL = process.env.LOGISTICS_LAYER_URL || 'http://localhost:8000/logistics';

export const optimize = async (req, res, next) => {
  try {
    const response = await axios.post(`${LOGISTICS_LAYER_URL}/optimize`, req.body);
    const optData = response.data;

    // Persist best crop logistics summary for authenticated users so Dashboard & Reports reflect real runs
    if (req.user && Array.isArray(optData?.results) && optData.results.length > 0) {
      try {
        const primary =
          optData.results.find((r) => r.crop === optData.overall_best_crop) || optData.results[0];
        const qtyQtl = Number(optData.quantity_qtl || req.body.quantity_qtl || 10);
        await MarketAnalysis.create({
          user: req.user._id,
          cropType: primary.crop,
          weightTons: qtyQtl / 10,
          farmLocation: {
            type: 'Point',
            coordinates: [Number(optData.lon), Number(optData.lat)],
          },
          markets: (primary.mandis || []).slice(0, 10).map((m) => {
            const roadKm = Math.round(m.estimated_road_km || m.distance_km || 0);
            const priceQtl = Math.round(m.modal_price_per_qtl || 0);
            const transportCost = Math.round((m.fee_breakdown?.transport_cost_per_qtl || 0) * qtyQtl);
            const rentCost = Math.round((m.fee_breakdown?.mandi_rent_per_qtl || 0) * qtyQtl);
            const netProfit = Math.round(m.true_net_profit || 0);
            return {
              name: m.mandi?.name || 'Unknown Mandi',
              distance: `${roadKm} km`,
              distanceKm: roadKm,
              price: `₹${priceQtl}/q`,
              pricePerQuintal: priceQtl,
              transport: `₹${transportCost.toLocaleString('en-IN')}`,
              transportCost,
              rent: `₹${rentCost.toLocaleString('en-IN')}`,
              rentCost,
              trueProfit: `₹${netProfit.toLocaleString('en-IN')}`,
              trueProfitValue: netProfit,
              best: Boolean(m.best),
              location: {
                type: 'Point',
                coordinates: [Number(m.mandi?.lon || 0), Number(m.mandi?.lat || 0)],
              },
            };
          }),
          bestMarket: primary.best_mandi_name || optData.overall_best_mandi || '',
        });
      } catch (dbErr) {
        console.warn('Could not persist Logistics MarketAnalysis:', dbErr.message);
      }
    }

    res.status(200).json({
      success: true,
      data: optData
    });
  } catch (error) {
    if (error.response) {
      console.error('Logistics Layer error response:', error.response.data);
      return res.status(error.response.status).json({
        success: false,
        message: error.response.data.detail || 'Error from Logistics Layer'
      });
    } else if (error.request) {
      console.error('Logistics Layer no response:', error.message);
      return res.status(503).json({
        success: false,
        message: 'Logistics Layer is unavailable'
      });
    } else {
      console.error('Logistics controller error:', error.message);
      next(error);
    }
  }
};

export const getNearbyMandis = async (req, res, next) => {
  try {
    const response = await axios.post(`${LOGISTICS_LAYER_URL}/mandis/nearby`, req.body);
    res.status(200).json({
      success: true,
      data: response.data
    });
  } catch (error) {
    next(error);
  }
};

export const getCrops = async (req, res, next) => {
  try {
    const response = await axios.get(`${LOGISTICS_LAYER_URL}/crops`);
    res.status(200).json({
      success: true,
      data: response.data
    });
  } catch (error) {
    next(error);
  }
};

export const getFees = async (req, res, next) => {
  try {
    const response = await axios.get(`${LOGISTICS_LAYER_URL}/config/fees`);
    res.status(200).json({
      success: true,
      data: response.data
    });
  } catch (error) {
    next(error);
  }
};
