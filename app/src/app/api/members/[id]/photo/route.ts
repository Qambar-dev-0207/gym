import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import {
  createSignedReadUrl,
  deletePrivateObject,
  MEMBER_PHOTOS_BUCKET,
  uploadPrivateObject,
} from "@/lib/storage";

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER", "DESK"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    select: { id: true, fullName: true, photoPath: true },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  const form = await req.formData();
  const file = form.get("photo");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Attach a photo file under 'photo'." }, { status: 400 });
  }

  const ext = ALLOWED_MIME[file.type.toLowerCase()];
  if (!ext) {
    return NextResponse.json({ error: "Only JPEG, PNG, or WebP images are allowed." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Photo must be between 1 byte and 2 MB." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const objectPath = `${session.gymId}/${member.id}.${ext}`;
  const uploaded = await uploadPrivateObject({
    bucket: MEMBER_PHOTOS_BUCKET,
    path: objectPath,
    bytes,
    contentType: file.type,
  });

  if (!uploaded.ok) {
    return NextResponse.json({ error: uploaded.error }, { status: uploaded.status });
  }

  if (member.photoPath && member.photoPath !== objectPath) {
    await deletePrivateObject(MEMBER_PHOTOS_BUCKET, member.photoPath);
  }

  await prisma.$transaction([
    prisma.member.update({
      where: { id: member.id },
      data: { photoPath: objectPath, photoUpdatedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        memberId: member.id,
        action: "MEMBER_PHOTO_UPDATED",
        reason: `Updated profile photo for ${member.fullName}`,
      },
    }),
  ]);

  const photoUrl = await createSignedReadUrl(MEMBER_PHOTOS_BUCKET, objectPath, 300);
  return NextResponse.json({ ok: true, photoUrl });
}

export async function DELETE(_req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiAuth(["OWNER"]);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const { id } = await context.params;

  const member = await prisma.member.findFirst({
    where: { id, gymId: session.gymId },
    select: { id: true, fullName: true, photoPath: true },
  });
  if (!member) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  if (member.photoPath) {
    await deletePrivateObject(MEMBER_PHOTOS_BUCKET, member.photoPath);
  }

  await prisma.$transaction([
    prisma.member.update({
      where: { id: member.id },
      data: { photoPath: null, photoUpdatedAt: null },
    }),
    prisma.auditLog.create({
      data: {
        gymId: session.gymId,
        actorUserId: session.userId,
        memberId: member.id,
        action: "MEMBER_PHOTO_REMOVED",
        reason: `Removed profile photo for ${member.fullName}`,
      },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
