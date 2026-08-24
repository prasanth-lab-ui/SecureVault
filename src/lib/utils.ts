import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function estimateStrength(password: string): { label: string; score: number; color: string } {
  if (!password) return { label: 'None', score: 0, color: 'bg-[#E2DED9]' };
  const len = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^a-zA-Z0-9]/.test(password);

  let charsetSize = 0;
  if (hasLower) charsetSize += 26;
  if (hasUpper) charsetSize += 26;
  if (hasDigit) charsetSize += 10;
  if (hasSymbol) charsetSize += 33;

  if (charsetSize === 0) return { label: 'Weak', score: 1, color: 'bg-[#E63946]' };

  const entropyBits = len * Math.log2(charsetSize);

  if (entropyBits < 36) return { label: 'Weak', score: 1, color: 'bg-[#E63946]' };
  if (entropyBits < 60) return { label: 'Fair', score: 2, color: 'bg-[#F4A261]' };
  if (entropyBits < 100) return { label: 'Strong', score: 3, color: 'bg-[#2A9D8F]' };
  if (entropyBits < 128) return { label: 'Very Strong', score: 4, color: 'bg-[#264653]' };
  return { label: 'Excellent', score: 5, color: 'bg-[#1A1A1A]' };
}
