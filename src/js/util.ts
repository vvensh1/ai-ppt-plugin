const WPS_Enum = {
  msoCTPDockPositionLeft:  0 as const,
  msoCTPDockPositionRight: 2 as const,
};

function GetUrlPath(): string {
  let e = decodeURI(document.location.toString());
  if (e.indexOf('/') !== -1)
    e = e.substring(0, e.lastIndexOf('/'));
  return e;
}

export default { WPS_Enum, GetUrlPath };
