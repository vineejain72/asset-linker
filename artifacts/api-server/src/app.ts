import express, { type Express, type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());

const API_CLIENT_KEY = process.env.API_CLIENT_KEY;

function requireClientKey(req: Request, res: Response, next: NextFunction): void {
  if (!API_CLIENT_KEY) {
    logger.error("API_CLIENT_KEY is not configured — rejecting request");
    res.status(503).json({ error: "Service unavailable." });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }

  const token = authHeader.slice(7);
  if (token !== API_CLIENT_KEY) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }

  next();
}

app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

app.post("/api/career/analyze", requireClientKey);
app.post("/api/career/fetch-job", requireClientKey);

app.use("/api", router);

export default app;
