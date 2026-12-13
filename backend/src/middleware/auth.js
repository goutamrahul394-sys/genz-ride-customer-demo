import { getAuth } from "firebase-admin/auth";

export async function requireFirebaseUser(req, res, next) {
  try {
    const header = req.get("authorization") || "";
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) return res.status(401).json({ error: "AUTH_REQUIRED" });
    const decoded = await getAuth().verifyIdToken(match[1], true);
    req.user = { uid: decoded.uid, email: decoded.email || null };
    return next();
  } catch {
    return res.status(401).json({ error: "INVALID_OR_EXPIRED_TOKEN" });
  }
}
