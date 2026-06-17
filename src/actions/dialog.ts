export const GETDOCNAME      = 'getDocName'      as const;
export const CREATETASKPANE  = 'createTaskpane'  as const;
export const NEWDOC          = 'newDoc'          as const;
export const ADDSTRING       = 'addString'       as const;
export const CLOSEDOC        = 'closeDoc'        as const;
export const SETDEMOSPAN     = 'setDemoSpan'     as const;
export const OPENWEB         = 'openWeb'         as const;

export type DialogActionType =
  | typeof GETDOCNAME
  | typeof CREATETASKPANE
  | typeof NEWDOC
  | typeof ADDSTRING
  | typeof CLOSEDOC
  | typeof SETDEMOSPAN
  | typeof OPENWEB;

export interface DialogAction {
  type: DialogActionType;
  data?: unknown;
}

export const getDocName     = (data?: unknown): DialogAction => ({ type: GETDOCNAME,     data });
export const createTaskpane = (data?: unknown): DialogAction => ({ type: CREATETASKPANE, data });
export const newDoc         = (data?: unknown): DialogAction => ({ type: NEWDOC,         data });
export const addString      = (data?: unknown): DialogAction => ({ type: ADDSTRING,      data });
export const closeDoc       = (data?: unknown): DialogAction => ({ type: CLOSEDOC,       data });
export const setDemoSpan    = (data?: unknown): DialogAction => ({ type: SETDEMOSPAN,    data });
export const openWeb        = (data?: unknown): DialogAction => ({ type: OPENWEB,        data });
