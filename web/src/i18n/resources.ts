import enapp from './en/app.json';
import ennav from './en/nav.json';
import entopbar from './en/topbar.json';
import enauth from './en/auth.json';
import encommon from './en/common.json';
import enstatus from './en/status.json';
import enroles from './en/roles.json';
import enrolesAdmin from './en/rolesAdmin.json';
import endocTypes from './en/docTypes.json';
import enforms from './en/forms.json';
import enhome from './en/home.json';
import endocuments from './en/documents.json';
import endetail from './en/detail.json';
import enactions from './en/actions.json';
import enapprovals from './en/approvals.json';
import ennotifications from './en/notifications.json';
import enproductivity from './en/productivity.json';
import ensettings from './en/settings.json';
import enerrors from './en/errors.json';
import enattachments from './en/attachments.json';
import enaudit_title from './en/audit-title.json';
import enaudit_field from './en/audit-field.json';
import ennotifprefs from './en/notifprefs.json';
import enaccount from './en/account.json';
import ensignatures from './en/signatures.json';
import enregister from './en/register.json';
import enaccess from './en/access.json';
import enpaper from './en/paper.json';
import enprint from './en/print.json';
import endocadmin from './en/docadmin.json';
import engranular from './en/granular.json';
import encapabilities from './en/capabilities.json';
import enarchive from './en/archive.json';
import entracking from './en/tracking.json';
import enreq from './en/req.json';
import enchat from './en/chat.json';
import endashboard from './en/dashboard.json';
import eninbox from './en/inbox.json';
import endelegation from './en/delegation.json';
import enflow from './en/flow.json';
import entheme from './en/theme.json';
import enbudgets from './en/budgets.json';
import encanvas from './en/canvas.json';
import enworkflows from './en/workflows.json';
import enreceipts from './en/receipts.json';
import enmonitoring from './en/monitoring.json';
import enconfigTransfer from './en/configTransfer.json';
import encsvImport from './en/csvImport.json';
import enlinks from './en/links.json';
import enautomation_title from './en/automation-title.json';
import enautomation_runs from './en/automation-runs.json';
import enlink from './en/link.json';
import enreference from './en/reference.json';
import enintegrations from './en/integrations.json';
import enscope from './en/scope.json';
import enadmin from './en/admin.json';
import endestinations from './en/destinations.json';
import enpendingChanges from './en/pendingChanges.json';
import enrules from './en/rules.json';
import eneta from './en/eta.json';
import encycleBoardNote from './en/cycleBoardNote.json';
import encycleNeedsSignature from './en/cycleNeedsSignature.json';
import endate from './en/date.json';
import ennavision from './en/navision.json';
import enportal from './en/portal.json';
import enpdfForm from './en/pdfForm.json';
import arapp from './ar/app.json';
import arnav from './ar/nav.json';
import artopbar from './ar/topbar.json';
import arauth from './ar/auth.json';
import arcommon from './ar/common.json';
import arstatus from './ar/status.json';
import arroles from './ar/roles.json';
import arrolesAdmin from './ar/rolesAdmin.json';
import ardocTypes from './ar/docTypes.json';
import arforms from './ar/forms.json';
import arhome from './ar/home.json';
import ardocuments from './ar/documents.json';
import ardetail from './ar/detail.json';
import aractions from './ar/actions.json';
import arapprovals from './ar/approvals.json';
import arnotifications from './ar/notifications.json';
import arproductivity from './ar/productivity.json';
import arsettings from './ar/settings.json';
import arerrors from './ar/errors.json';
import arattachments from './ar/attachments.json';
import araudit_title from './ar/audit-title.json';
import araudit_field from './ar/audit-field.json';
import arnotifprefs from './ar/notifprefs.json';
import araccount from './ar/account.json';
import arsignatures from './ar/signatures.json';
import arregister from './ar/register.json';
import araccess from './ar/access.json';
import arpaper from './ar/paper.json';
import arprint from './ar/print.json';
import ardocadmin from './ar/docadmin.json';
import argranular from './ar/granular.json';
import arcapabilities from './ar/capabilities.json';
import ararchive from './ar/archive.json';
import artracking from './ar/tracking.json';
import arreq from './ar/req.json';
import archat from './ar/chat.json';
import ardashboard from './ar/dashboard.json';
import arinbox from './ar/inbox.json';
import ardelegation from './ar/delegation.json';
import arflow from './ar/flow.json';
import artheme from './ar/theme.json';
import arbudgets from './ar/budgets.json';
import arcanvas from './ar/canvas.json';
import arworkflows from './ar/workflows.json';
import arreceipts from './ar/receipts.json';
import armonitoring from './ar/monitoring.json';
import arconfigTransfer from './ar/configTransfer.json';
import arcsvImport from './ar/csvImport.json';
import arlinks from './ar/links.json';
import arautomation_title from './ar/automation-title.json';
import arautomation_runs from './ar/automation-runs.json';
import arlink from './ar/link.json';
import arreference from './ar/reference.json';
import arintegrations from './ar/integrations.json';
import arscope from './ar/scope.json';
import aradmin from './ar/admin.json';
import ardestinations from './ar/destinations.json';
import arpendingChanges from './ar/pendingChanges.json';
import arrules from './ar/rules.json';
import areta from './ar/eta.json';
import arcycleBoardNote from './ar/cycleBoardNote.json';
import arcycleNeedsSignature from './ar/cycleNeedsSignature.json';
import ardate from './ar/date.json';
import arnavision from './ar/navision.json';
import arportal from './ar/portal.json';
import arpdfForm from './ar/pdfForm.json';
import { guideAr, guideEn } from './guide-resources';
import { applyTerminology } from './terminology';

type Dict = { [key: string]: string | Dict };

/** Deep-merges `extra` over `base` without mutating either. */
function merge(base: Dict, extra: Dict): Dict {
  const out: Dict = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    const existing = out[key];
    out[key] =
      value && typeof value === 'object' && existing && typeof existing === 'object'
        ? merge(existing, value)
        : value;
  }
  return out;
}

/**
 * The dictionaries exactly as the app loads them: one JSON file per
 * namespace under en/ and ar/, the welcome/guide/tutorial strings merged
 * in, and the Location terminology applied over every string. Tests import
 * these, not the raw JSON, so what they prove is what a person reads.
 */
export const enJson: Dict = [enapp, ennav, entopbar, enauth, encommon, enstatus, enroles, enrolesAdmin, endocTypes, enforms, enhome, endocuments, endetail, enactions, enapprovals, ennotifications, ensettings, enerrors, enattachments, enaudit_title, enaudit_field, ennotifprefs, enaccount, ensignatures, enregister, enaccess, enpaper, enprint, endocadmin, engranular, encapabilities, enarchive, entracking, enreq, enchat, endashboard, eninbox, endelegation, enflow, entheme, enbudgets, encanvas, enworkflows, enreceipts, enmonitoring, enconfigTransfer, encsvImport, enlinks, enautomation_title, enautomation_runs, enlink, enreference, enintegrations, enscope, enadmin, endestinations, enpendingChanges, enrules, eneta, encycleBoardNote, encycleNeedsSignature, endate, ennavision, enportal, enpdfForm, enproductivity].reduce((a, p) => merge(a, p as Dict), {} as Dict);
export const arJson: Dict = [arapp, arnav, artopbar, arauth, arcommon, arstatus, arroles, arrolesAdmin, ardocTypes, arforms, arhome, ardocuments, ardetail, aractions, arapprovals, arnotifications, arsettings, arerrors, arattachments, araudit_title, araudit_field, arnotifprefs, araccount, arsignatures, arregister, araccess, arpaper, arprint, ardocadmin, argranular, arcapabilities, ararchive, artracking, arreq, archat, ardashboard, arinbox, ardelegation, arflow, artheme, arbudgets, arcanvas, arworkflows, arreceipts, armonitoring, arconfigTransfer, arcsvImport, arlinks, arautomation_title, arautomation_runs, arlink, arreference, arintegrations, arscope, aradmin, ardestinations, arpendingChanges, arrules, areta, arcycleBoardNote, arcycleNeedsSignature, ardate, arnavision, arportal, arpdfForm, arproductivity].reduce((a, p) => merge(a, p as Dict), {} as Dict);
export const enResources: Dict = applyTerminology(
  merge(enJson, guideEn as unknown as Dict),
  'en',
);
export const arResources: Dict = applyTerminology(
  merge(arJson, guideAr as unknown as Dict),
  'ar',
);
