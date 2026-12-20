import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app";
import { User } from "../src/models/User";
import { Contact } from "../src/models/Contact";
import { Interaction } from "../src/models/Interaction";

jest.mock("../src/models/User", () => ({ User: { create: jest.fn(), findOne: jest.fn(), findById: jest.fn() } }));
jest.mock("../src/models/Contact", () => ({ Contact: {
  find: jest.fn(), countDocuments: jest.fn(), create: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), findOneAndDelete: jest.fn()
} }));
jest.mock("../src/models/Interaction", () => ({ Interaction: { find: jest.fn(), countDocuments: jest.fn() } }));

const mockedUser = User as unknown as {
  create: jest.Mock; findOne: jest.Mock; findById: jest.Mock;
};
const mockedContact = Contact as unknown as {
  find: jest.Mock; create: jest.Mock; findOne: jest.Mock;
  findOneAndUpdate: jest.Mock; findOneAndDelete: jest.Mock;
};
const mockedInteraction = Interaction as unknown as {
  find: jest.Mock;
  countDocuments: jest.Mock;
};
const userId = "507f1f77bcf86cd799439011";
const authToken = jwt.sign({}, process.env.JWT_SECRET ?? "development-only-change-me", { subject: userId });

beforeEach(() => {
  mockedUser.findById.mockReturnValue({ select: jest.fn().mockResolvedValue({ id: userId }) });
});

describe("authentication", () => {
  it("validates registration and returns a token", async () => {
    mockedUser.create.mockResolvedValue({ id: userId, name: "Sam", email: "sam@example.com" });
    const response = await request(app).post("/api/auth/register").send({
      name: "Sam", email: "sam@example.com", password: "password123"
    });
    expect(response.status).toBe(201);
    expect(response.body.token).toBeTruthy();
    expect(mockedUser.create).toHaveBeenCalledWith({
      name: "Sam", email: "sam@example.com", passwordHash: "password123"
    });
  });

  it("rejects malformed registration data", async () => {
    const response = await request(app).post("/api/auth/register").send({ email: "bad" });
    expect(response.status).toBe(400);
    expect(mockedUser.create).not.toHaveBeenCalled();
  });

  it("authenticates with a valid password", async () => {
    const user = {
      id: userId,
      name: "Sam",
      email: "sam@example.com",
      comparePassword: jest.fn().mockResolvedValue(true)
    };
    mockedUser.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });
    const response = await request(app).post("/api/auth/login").send({
      email: "SAM@example.com", password: "password123"
    });
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe("sam@example.com");
    expect(user.comparePassword).toHaveBeenCalledWith("password123");
  });

  it("requires a valid bearer token for /me", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    mockedUser.findById.mockReturnValueOnce({ select: jest.fn().mockResolvedValue({ id: userId, name: "Sam", email: "sam@example.com" }) });
    expect((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${authToken}`)).status).toBe(200);
  });
});

describe("contacts", () => {
  it("scopes list and detail queries to the authenticated user", async () => {
    mockedContact.find.mockReturnValue({ sort: jest.fn().mockReturnValue({ skip: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue([]) }) }) });
    (mockedContact as any).countDocuments.mockResolvedValue(0);
    const listResponse = await request(app).get("/api/contacts").set("Authorization", `Bearer ${authToken}`);
    expect(listResponse.status).toBe(200);
    expect(listResponse.body.items).toEqual([]);
    expect(mockedContact.find).toHaveBeenCalledWith({ userId });

    mockedContact.findOne.mockResolvedValue(null);
    expect((await request(app).get(`/api/contacts/${userId}`).set("Authorization", `Bearer ${authToken}`)).status).toBe(404);
    expect(mockedContact.findOne).toHaveBeenCalledWith({ _id: userId, userId });
  });

  describe("interaction history", () => {
    it("returns paginated saved records scoped to the signed-in user", async () => {
      const query = {
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([{ _id: "record-51", transcript: "Past context" }])
      };
      mockedInteraction.find.mockReturnValue(query);
      mockedInteraction.countDocuments.mockResolvedValue(51);

      const response = await request(app)
        .get("/api/contacts/history/interactions?page=2")
        .set("Authorization", `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.items).toHaveLength(1);
      expect(response.body.pagination).toEqual({ page: 2, limit: 50, total: 51, pages: 2 });
      expect(mockedInteraction.find).toHaveBeenCalledWith({ userId });
      expect(query.populate).toHaveBeenCalledWith("contactId", "name");
      expect(query.skip).toHaveBeenCalledWith(50);
    });
  });

  it("creates and updates only validated contact fields for the owner", async () => {
    mockedContact.create.mockImplementation(async (data) => data);
    const createResponse = await request(app).post("/api/contacts")
      .set("Authorization", `Bearer ${authToken}`).send({ name: "Taylor", notes: "Met at work" });
    expect(createResponse.status).toBe(201);
    expect(mockedContact.create).toHaveBeenCalledWith({ name: "Taylor", notes: "Met at work", userId });

    mockedContact.findOneAndUpdate.mockResolvedValue({ name: "Updated" });
    const id = "507f1f77bcf86cd799439012";
    expect((await request(app).patch(`/api/contacts/${id}`)
      .set("Authorization", `Bearer ${authToken}`).send({ name: "Updated" })).status).toBe(200);
    expect(mockedContact.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: id, userId }, { name: "Updated" }, { new: true, runValidators: true }
    );
  });

  it("deletes only contacts belonging to the authenticated user", async () => {
    mockedContact.findOneAndDelete.mockResolvedValue({ _id: userId });
    const response = await request(app).delete(`/api/contacts/${userId}`)
      .set("Authorization", `Bearer ${authToken}`);
    expect(response.status).toBe(204);
    expect(mockedContact.findOneAndDelete).toHaveBeenCalledWith({ _id: userId, userId });
  });
});
