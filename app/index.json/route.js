import { searchIndex } from '../../lib/models.js';

export const dynamic = 'force-static';
export const GET = () => Response.json(searchIndex());
