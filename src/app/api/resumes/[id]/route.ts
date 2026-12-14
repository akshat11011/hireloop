import { Readable } from 'stream';
import { getCurrentUser } from '@/server/session';
import { applicationResumeId, myResumeId, openResume, resumeAccess } from '@/server/services/profile';

/**
 * GET /api/resumes/me             → my own resume
 * GET /api/resumes/app-<appId>    → the resume sent with an application (applicant or that job's recruiter)
 * Anyone else gets 404, the same answer as "no such file", so file ids can't be probed.
 */
export async function GET(_req: Request, ctx: RouteContext<'/api/resumes/[id]'>) {
  const user = await getCurrentUser();
  if (!user) return new Response('Log in to view resumes', { status: 401 });

  const { id } = await ctx.params;
  const fileId = id === 'me' ? await myResumeId(user.id) : id.startsWith('app-') ? await applicationResumeId(user.id, id.slice(4)) : null;
  const file = fileId ? await resumeAccess(user.id, fileId) : null;
  if (!file) return new Response('Not found', { status: 404 });

  const stream = Readable.toWeb(openResume(file.id)) as ReadableStream;
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(file.length),
      // inline = open in the browser's PDF viewer; the name is cleaned when uploaded
      'Content-Disposition': `inline; filename="${file.fileName.replace(/"/g, '')}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      // a PDF can contain scripts: sandbox it so it can't act as this site
      'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; object-src 'self'",
    },
  });
}
