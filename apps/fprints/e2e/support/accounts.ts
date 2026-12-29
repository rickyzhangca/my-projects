/** The accounts in seed.sql. They exist only in the test database. */
export const ada = {
  id: "00000000-0000-4000-8000-00000000000a",
  email: "ada@test.localhost",
};
export const bob = {
  id: "00000000-0000-4000-8000-00000000000b",
  email: "bob@test.localhost",
};
export const PASSWORD = "factory-must-grow";

export const APP_PORT = 5191;
export const BACKEND_PORT = 54_421;
export const FUNCTIONS_PORT = 54_430;
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

export const PUBLISHABLE_KEY = "test-publishable-key";
export const SECRET_KEY = "test-secret-key";
