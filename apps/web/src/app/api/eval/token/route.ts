
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";
import { prisma } from "../../../../../lib/prisma";

const allowedDiets = [
  "veg",
  "jain",
  "eggetarian",
  "nonveg",
] as const;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { diet, allergens, city, budget } = body;

    // Validate diet
    if (
      typeof diet !== "string" ||
      !allowedDiets.includes(diet as (typeof allowedDiets)[number])
    ) {
      return NextResponse.json(
        { error: "Invalid diet preference." },
        { status: 400 }
      );
    }

    // Validate city
    if (
      typeof city !== "string" ||
      city.trim().length === 0
    ) {
      return NextResponse.json(
        { error: "A valid city is required." },
        { status: 400 }
      );
    }

    // Validate allergens
    if (
      !Array.isArray(allergens) ||
      !allergens.every((item) => typeof item === "string")
    ) {
      return NextResponse.json(
        { error: "Allergens must be an array of strings." },
        { status: 400 }
      );
    }

    // Validate budget
    if (
      !Number.isInteger(budget) ||
      budget <= 0
    ) {
      return NextResponse.json(
        { error: "Budget must be a positive integer." },
        { status: 400 }
      );
    }

    // Generate original token
    const token = randomBytes(32).toString("hex");

    // Hash token before database storage
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    // Map diet to Prisma enum
    const dietMap = {
      veg: "VEG",
      jain: "JAIN",
      eggetarian: "EGGETARIAN",
      nonveg: "NONVEG",
    } as const;

    // Create user and token together
    await prisma.user.create({
      data: {
        city: city.trim(),
        diet: dietMap[diet as keyof typeof dietMap],
        allergens,
        defaultBudget: budget,

        tokens: {
          create: {
            tokenHash,
            expiresAt: new Date(
              Date.now() + 24 * 60 * 60 * 1000
            ),
          },
        },
      },
    });

    return NextResponse.json({
      token,
    });

  } catch (error) {
    console.error("Token generation failed:", error);

    return NextResponse.json(
      { error: "Unable to generate evaluation token." },
      { status: 500 }
    );
  }
}
