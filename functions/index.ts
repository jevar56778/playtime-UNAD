import { createDatabaseClient, createSiteContext, errorResponse } from './_qoder/backend.mjs';
import { createStorageClient } from './_qoder/storage.mjs';
import { createApplication } from './app.mjs';
import { compatDatabase } from './db-compat.mjs';

// Autenticación y sesión propias (cookie HttpOnly), no la identidad de plataforma.
const handle = createApplication({
  db: compatDatabase(createDatabaseClient()),
  storage: createStorageClient(),
});

Deno.serve(async (request) => {
  let context;
  try {
    context = createSiteContext(request, { forwardApplicationCredentials: true });
    return await handle(context);
  } catch (error) {
    return errorResponse(error, context?.requestId);
  }
});
