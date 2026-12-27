
import { NextRequest, NextResponse } from "next/server";
import { hash } from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { prisma } from "../../../../../lib/prisma";
import { DietType } from "@prisma/client";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const {
      name,
      email,
      password,
      city,
      address,
      diet,
      allergens = [],
      defaultBudget = 500,
    } = body;

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== "string" ||
      password.length < 8 ||
      typeof city !== "string" ||
      city.trim().length < 2 ||
      !Object.values(DietType).includes(
        String(diet).toUpperCase() as DietType
      ) ||
      !Array.isArray(allergens) ||
      !allergens.every(
        (item: unknown) =>
          typeof item === "string" && item.trim().length > 0
      ) ||
      !Number.isInteger(defaultBudget) ||
      defaultBudget <= 0
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid signup details." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hash(password, 12);
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: normalizedEmail,
        passwordHash,
        city: city.trim(),
        address:
          typeof address === "string" && address.trim().length >= 5
            ? address.trim()
            : null,
        diet: String(diet).toUpperCase() as DietType,
        allergens: [
          ...new Set<string>(
            allergens.map((item: string) =>
              item.trim().toLowerCase()
            )
          ),
        ],
        defaultBudget,
        tokens: {
          create: {
            tokenHash,
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully.",
        token: rawToken,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          city: user.city,
          diet: user.diet,
          allergens: user.allergens,
          defaultBudget: user.defaultBudget,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to create account." },
      { status: 500 }
    );
  }
}
