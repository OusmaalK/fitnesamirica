import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// MIDDLEWARE DÉSACTIVÉ POUR LE TEST
export function middleware(request: NextRequest) {
  // On laisse tout passer sans rien vérifier
  return NextResponse.next();
}