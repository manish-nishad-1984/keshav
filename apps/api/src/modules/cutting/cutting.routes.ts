import { Router } from 'express';
import { asyncHandler } from '../../lib/asyncHandler';
import { requirePermission } from '../../middleware/authorize';
import { patternTypesRouter } from '../pattern-types/pattern-types.routes';
import { colorsRouter } from '../colors/colors.routes';
import { sizesRouter } from '../sizes/sizes.routes';
import * as controller from './cutting.controller';

export const cuttingRouter = Router();

cuttingRouter.use('/pattern-types', patternTypesRouter);
cuttingRouter.use('/colors', colorsRouter);
cuttingRouter.use('/sizes', sizesRouter);

// Registered before /:id so a lot number lookup isn't swallowed by the id route — used by
// Daily Production Entry to resolve a typed-in lot number to its cutting entry.
cuttingRouter.get('/lot/:lotNumber', requirePermission('production_entries:view'), asyncHandler(controller.getByLotNumber));

// Cloth photo of each colour of a lot, for screens that list quantities per colour.
cuttingRouter.get('/color-photos/:cuttingEntryId', asyncHandler(controller.colorPhotos));

// Header lot lookup: the full story of one lot (before /:id).
cuttingRouter.get('/history/:lotNumber', requirePermission('cutting:view'), asyncHandler(controller.lotHistory));

// Cutting labour rates (Settings → Cutting rates).
cuttingRouter.get('/rates', requirePermission('cutting:view'), asyncHandler(controller.getRates));
cuttingRouter.get('/karigar-options', requirePermission('cutting:view'), asyncHandler(controller.karigarOptions));
cuttingRouter.put('/rates', requirePermission('company_settings:update'), asyncHandler(controller.saveRates));

cuttingRouter.get('/', requirePermission('cutting:view'), asyncHandler(controller.list));
cuttingRouter.get('/:id', requirePermission('cutting:view'), asyncHandler(controller.get));
cuttingRouter.post('/', requirePermission('cutting:create'), asyncHandler(controller.create));
cuttingRouter.patch('/:id', requirePermission('cutting:update'), asyncHandler(controller.update));
cuttingRouter.delete('/:id', requirePermission('cutting:delete'), asyncHandler(controller.remove));
// Admin reset of a lot: lists, then removes, everything entered against it.
cuttingRouter.get('/:id/deletion-summary', requirePermission('cutting:manage'), asyncHandler(controller.deletionSummary));
cuttingRouter.delete('/:id/everything', requirePermission('cutting:manage'), asyncHandler(controller.removeWithEverything));
cuttingRouter.post('/:id/close', requirePermission('cutting:manage'), asyncHandler(controller.close));
cuttingRouter.post('/:id/reopen', requirePermission('cutting:manage'), asyncHandler(controller.reopen));
