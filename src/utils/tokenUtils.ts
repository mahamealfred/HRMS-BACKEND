// src/utils/tokenUtils.ts
import jwt from 'jsonwebtoken';

export const generateTokens = (userId: string, rememberMe: boolean = false) => {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET!,
    { expiresIn: '1d' }
  );

  const refreshToken = jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET!,
    { expiresIn: rememberMe ? '30d' : '7d' }
  );

  return { accessToken, refreshToken };
};