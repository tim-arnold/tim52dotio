import { buildLlmsTxt } from '@/lib/llms';
import { getProjects, getServiceCards } from '@/lib/sanity.queries';

export const dynamic = 'force-static';

export async function GET() {
  const [services, projects] = await Promise.all([getServiceCards(), getProjects()]);
  return new Response(buildLlmsTxt(services, projects), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
