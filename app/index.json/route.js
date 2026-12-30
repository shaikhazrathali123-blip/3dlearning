import { fullIndex } from '../../lib/study.js';

export const dynamic = 'force-static';
export const GET = () => Response.json(fullIndex());
