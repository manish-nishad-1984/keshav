import { Router, type Request, type Response } from 'express';
import { asyncHandler } from '../../lib/asyncHandler';
import { ok, okList } from '../../lib/response';
import { requirePermission } from '../../middleware/authorize';
import { gstBillSchema } from '../deliveries/deliveries.schema';
import { notifyWhatsapp } from '../whatsapp/whatsapp.events';
import { createOutsourceSchema, listOutsourceQuerySchema, outsourceSummaryQuerySchema, updateOutsourceSchema } from './outsource-challans.schema';
import * as service from './outsource-challans.service';

export const outsourceChallansRouter = Router();

// Same permissions as Delivery: it is the second tab of that screen.
const view = requirePermission('deliveries:view');
const org = (req: Request) => req.auth!.organizationId;

outsourceChallansRouter.get(
  '/',
  view,
  asyncHandler(async (req: Request, res: Response) => {
    const query = listOutsourceQuerySchema.parse(req.query);
    const { items, total } = await service.list(org(req), query);
    okList(res, items, query.page, query.pageSize, total);
  }),
);
outsourceChallansRouter.get(
  '/summary',
  view,
  asyncHandler(async (req: Request, res: Response) => {
    ok(res, await service.summary(org(req), outsourceSummaryQuerySchema.parse(req.query)));
  }),
);
outsourceChallansRouter.get(
  '/:id/challan',
  view,
  asyncHandler(async (req: Request, res: Response) => {
    ok(res, await service.getChallan(org(req), req.params.id));
  }),
);
outsourceChallansRouter.post(
  '/',
  requirePermission('deliveries:create'),
  asyncHandler(async (req: Request, res: Response) => {
    const challan = await service.create(org(req), createOutsourceSchema.parse(req.body), req.auth!.userId);
    ok(res, challan, 201);
    notifyWhatsapp(org(req), 'OUTSOURCE_CHALLAN', challan.id);
  }),
);
outsourceChallansRouter.patch(
  '/:id/gst-bill',
  requirePermission('deliveries:update'),
  asyncHandler(async (req: Request, res: Response) => {
    ok(res, await service.setGstBill(org(req), req.params.id, gstBillSchema.parse(req.body).gstBillNumber, req.auth!.userId));
  }),
);
outsourceChallansRouter.patch(
  '/:id',
  requirePermission('deliveries:update'),
  asyncHandler(async (req: Request, res: Response) => {
    ok(res, await service.update(org(req), req.params.id, updateOutsourceSchema.parse(req.body), req.auth!.userId));
  }),
);
outsourceChallansRouter.delete(
  '/:id',
  requirePermission('deliveries:delete'),
  asyncHandler(async (req: Request, res: Response) => {
    await service.remove(org(req), req.params.id);
    ok(res, { deleted: true });
  }),
);
