import { handleApiError, jsonOk, requireUser } from "@/lib/api";

export async function GET() {
  try {
    const user = await requireUser();
    return jsonOk(user);
  } catch (error) {
    return handleApiError(error);
  }
}
