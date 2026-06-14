import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRoute from "./routers/routeUsers.js";
import produkRoute from "./routers/routeProduk.js";
import mesinRoute from "./routers/routeMesin.js";
import shiftRoute from "./routers/routeShift.js";
import lineRoute from "./routers/routeLine.js";
import produksiRoute from "./routers/routeProduksi.js";
import monitoringMesinRoute from "./routers/routeMonitoringMesin.js";
import laporan from "./routers/routeLaporan.js";

const app = express();
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use("/uploads", express.static("uploads"));

app.use("/users", userRoute);
app.use("/produk", produkRoute);
app.use("/mesin", mesinRoute);
app.use("/shift", shiftRoute);
app.use("/line", lineRoute);
app.use("/produksi", produksiRoute);
app.use("/monitoring-mesin", monitoringMesinRoute);
app.use("/laporan", laporan);







export default app;
