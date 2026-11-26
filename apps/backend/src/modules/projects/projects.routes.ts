import { Router } from "express";
import { requireAuth, requireScopes } from "../../middlewares/auth.middleware";
import { validateBody, validateParams } from "../../middlewares/validate.middleware";
import { ProjectController } from "./projects.controller";
import {
  createProjectSchema, idParamSchema, invitationIdParamSchema, inviteMemberSchema, memberIdParamSchema,
  projectIdParamSchema, updateProjectSchema, updateMemberRoleSchema,
} from "./projects.validator";

const router = Router();
const controller = new ProjectController();

router.use(requireAuth);
const read = requireScopes("projects:read");
const write = requireScopes("projects:write");
router.get("/", read, controller.list);
router.get("/accessible", read, controller.listUserProjects);
router.get("/invitations/pending", read, controller.listPendingInvitations);
router.post("/invitations/:invitationId/accept", write, validateParams(invitationIdParamSchema), controller.acceptInvitation);
router.post("/invitations/:invitationId/decline", write, validateParams(invitationIdParamSchema), controller.declineInvitation);
router.delete("/invitations/:invitationId", write, validateParams(invitationIdParamSchema), controller.cancelInvitation);
router.post("/", write, validateBody(createProjectSchema), controller.create);
router.post("/:id/leave", write, validateParams(idParamSchema), controller.leave);
router.get("/:id/summary", read, validateParams(idParamSchema), controller.summary);
router.get("/:id", read, validateParams(idParamSchema), controller.getById);
router.patch("/:id", write, validateParams(idParamSchema), validateBody(updateProjectSchema), controller.update);
router.patch("/:id/default", write, validateParams(idParamSchema), controller.setDefault);
router.delete("/:id", write, validateParams(idParamSchema), controller.delete);
router.get("/:projectId/members", read, validateParams(projectIdParamSchema), controller.listMembers);
router.get("/:projectId/invitations", read, validateParams(projectIdParamSchema), controller.listProjectInvitations);
router.post("/:projectId/invitations", write, validateParams(projectIdParamSchema), validateBody(inviteMemberSchema), controller.inviteMember);
router.delete("/:projectId/members/:memberId", write, validateParams(memberIdParamSchema), controller.removeMember);
router.patch("/:projectId/members/:memberId/role", write, validateParams(memberIdParamSchema), validateBody(updateMemberRoleSchema), controller.updateMemberRole);

export default router;
