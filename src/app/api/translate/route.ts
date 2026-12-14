import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import Anthropic from "@anthropic-ai/sdk";
import { verifyToken } from "@/lib/auth";

const client = new Anthropic();

// Only the admin panel translates products; the check keeps the API key from
// being spent by anyone who finds the endpoint.
async function requireAdmin() {
  const token = (await cookies()).get("token")?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload || payload.role !== "admin") return null;
  return payload;
}

export async function POST(req: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const { name, description } = await req.json();
  if (!name) {
    return NextResponse.json({ error: "Nombre requerido" }, { status: 400 });
  }

  const input = description ? `Name: "${name}"\nDescription: "${description}"` : `Name: "${name}"`;

  try {
    const message = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 4096,
      output_config: { effort: "low" },
      messages: [
        {
          role: "user",
          content: `You are a translator for a brunch restaurant menu. Translate the following Spanish product info into English, French and Catalan. Return ONLY a valid JSON object with exactly these keys: name_en, description_en, name_fr, description_fr, name_ca, description_ca. If there is no description, use an empty string for description fields. Keep translations natural and appetizing for a restaurant menu.\n\n${input}`,
        },
      ],
    });

    if (message.stop_reason === "refusal") {
      return NextResponse.json({ error: "No se pudo traducir este texto" }, { status: 422 });
    }
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "No se pudo parsear la traducción" }, { status: 500 });
    }
    return NextResponse.json(JSON.parse(jsonMatch[0]));
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ error: "Falta la clave de Anthropic en el servidor" }, { status: 500 });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ error: "Demasiadas traducciones seguidas. Prueba en un momento." }, { status: 429 });
    }
    return NextResponse.json({ error: "Error al procesar la traducción" }, { status: 500 });
  }
}
