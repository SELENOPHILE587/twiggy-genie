
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getAuthenticatedUser } from "../../../../lib/auth";
import { DietType, Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      profile: {
        name: user.name,
        city: user.city,
        address: user.address,
        diet: user.diet,
        allergens: user.allergens,
        defaultBudget: user.defaultBudget,
      },
    });
  } catch (error) {
    console.error("Profile retrieval failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to retrieve profile." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized." },
        { status: 401 }
      );
    }

    const body = await request.json();

    const allowedFields = [
      "name",
      "city",
      "address",
      "diet",
      "allergens",
      "defaultBudget",
    ];

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).length === 0 ||
      Object.keys(body).some(
        (key) => !allowedFields.includes(key)
      )
    ) {
      return NextResponse.json(
        { success: false, error: "Invalid profile fields." },
        { status: 400 }
      );
    }

    const data: Prisma.UserUpdateInput = {};

    if (body.name !== undefined) {
      if (typeof body.name !== "string") {
        return NextResponse.json(
          { success: false, error: "Invalid name." },
          { status: 400 }
        );
      }

      data.name = body.name.trim();
    }

    if (body.city !== undefined) {
      if (
        typeof body.city !== "string" ||
        body.city.trim().length < 2
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid city." },
          { status: 400 }
        );
      }

      data.city = body.city.trim();
    }

    if (body.address !== undefined) {
      if (
        body.address !== null &&
        (typeof body.address !== "string" ||
          body.address.trim().length < 5)
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid delivery address." },
          { status: 400 }
        );
      }

      data.address =
        body.address === null ? null : body.address.trim();
    }

    if (body.diet !== undefined) {
      const diet = String(body.diet).toUpperCase();

      if (!Object.values(DietType).includes(diet as DietType)) {
        return NextResponse.json(
          { success: false, error: "Invalid dietary preference." },
          { status: 400 }
        );
      }

      data.diet = diet as DietType;
    }

    if (body.allergens !== undefined) {
      if (
        !Array.isArray(body.allergens) ||
        !body.allergens.every(
          (item: unknown) =>
            typeof item === "string" && item.trim().length > 0
        )
      ) {
        return NextResponse.json(
          { success: false, error: "Invalid allergens list." },
          { status: 400 }
        );
      }

    const normalizedAllergens: string[] = Array.from(
  new Set<string>(
    (body.allergens as string[]).map((item: string) =>
      item.trim().toLowerCase()
    )
  )
);
data.allergens = normalizedAllergens;
    }

    if (body.defaultBudget !== undefined) {
      if (
        !Number.isInteger(body.defaultBudget) ||
        body.defaultBudget <= 0
      ) {
        return NextResponse.json(
          { success: false, error: "Budget must be a positive integer." },
          { status: 400 }
        );
      }

      data.defaultBudget = body.defaultBudget;
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data,
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully.",
      profile: {
        name: updatedUser.name,
        city: updatedUser.city,
        address: updatedUser.address,
        diet: updatedUser.diet,
        allergens: updatedUser.allergens,
        defaultBudget: updatedUser.defaultBudget,
      },
    });
  } catch (error) {
    console.error("Profile update failed:", error);

    return NextResponse.json(
      { success: false, error: "Unable to update profile." },
      { status: 500 }
    );
  }
}
