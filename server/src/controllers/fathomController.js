import axios from 'axios';
import CropPlan from '../models/CropPlan.js';

const FATHOM_LAYER_URL = process.env.FATHOM_LAYER_URL || 'http://localhost:8000/fathom';

export const getRecommendations = async (req, res, next) => {
  try {
    const { soil_type, soil_quality, land_acres, budget_inr, lat, lon } = req.body;

    if (!soil_type || soil_quality === undefined || land_acres === undefined || budget_inr === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required parameters: soil_type, soil_quality, land_acres, or budget_inr'
      });
    }

    const response = await axios.post(`${FATHOM_LAYER_URL}/recommend`, {
      soil_type,
      soil_quality: Number(soil_quality),
      land_acres: Number(land_acres),
      budget_inr: Number(budget_inr),
      lat: lat ? Number(lat) : null,
      lon: lon ? Number(lon) : null
    });

    const fathomData = response.data;

    // Persist plan for authenticated users so Dashboard & Reports show real Fathom plans
    if (req.user && Array.isArray(fathomData?.allocations) && fathomData.allocations.length > 0) {
      try {
        await CropPlan.create({
          user: req.user._id,
          budget: Number(budget_inr),
          landSize: Number(land_acres),
          allocations: fathomData.allocations.map((a) => ({
            name: a.crop,
            acres: a.acres,
            cost: a.cost,
            expectedRevenue: a.revenue,
            color: a.color || '#00e87a',
          })),
          summary: {
            totalAllocated: fathomData.total_acres || 0,
            totalCost: fathomData.total_cost || 0,
            totalRevenue: fathomData.total_revenue || 0,
            expectedProfit: fathomData.expected_profit || 0,
          },
          mlOptimizationData: fathomData,
          status: 'active',
        });
      } catch (dbErr) {
        console.warn('Could not persist Fathom CropPlan:', dbErr.message);
      }
    }

    res.status(200).json({
      success: true,
      data: fathomData
    });
  } catch (error) {
    if (error.response) {
      console.error('Fathom Layer error response:', error.response.data);
      return res.status(error.response.status).json({
        success: false,
        message: error.response.data.detail || 'Error from Fathom Layer'
      });
    } else if (error.request) {
      console.error('Fathom Layer no response:', error.message);
      return res.status(503).json({
        success: false,
        message: 'Fathom Layer is unavailable'
      });
    } else {
      console.error('Fathom controller error:', error.message);
      next(error);
    }
  }
};

export const downloadPlanPdf = async (req, res, next) => {
  try {
    const response = await axios.post(`${FATHOM_LAYER_URL}/plan-pdf`, req.body, {
      responseType: 'arraybuffer',
      timeout: 30000,
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=CropHub_Fathom_Plan.pdf');
    return res.status(200).send(Buffer.from(response.data));
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json({
        success: false,
        message: 'Failed to generate Fathom PDF report',
      });
    }
    if (error.request) {
      return res.status(503).json({
        success: false,
        message: 'Fathom Layer is unavailable',
      });
    }
    next(error);
  }
};
