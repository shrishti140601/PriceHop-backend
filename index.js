import express from 'express';
import dotenv from 'dotenv';
import ScraperRoutes from './routes/ScraperRoutes.js';
import cors from 'cors';


dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());
// Routes integration
app.use('/api',ScraperRoutes);

app.listen(PORT, () => {
  console.log(`SERVER IS LIVE AT PORT ${PORT}`);
});
