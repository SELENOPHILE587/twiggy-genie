
import { NextRequest, NextResponse } from "next/server";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { getAuthenticatedUser } from "../../../lib/auth";
import { createMcpServer } from "../../../lib/mcp/server";


async function handleMcpRequest(request: NextRequest) {
  try {
    // 1. Authenticate the user using their Bearer token
    const user = await getAuthenticatedUser(request);

    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized. A valid Bearer token is required.",
        },
        { status: 401 }
      );
    }

    // 2. Create an MCP server for this authenticated user
    const server = createMcpServer(user.id);

    // 3. Create a stateless Streamable HTTP transport
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    // 4. Connect the server to the transport
    await server.connect(transport);

    // 5. Handle the incoming MCP request
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("MCP request failed:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Internal MCP server error.",
      },
      { status: 500 }
    );
  }
}

export {
  handleMcpRequest as GET,
  handleMcpRequest as POST,
  handleMcpRequest as DELETE,
};
