export interface GetUserInfoAction {
  type: 'GET_USER_INFO';
  data: unknown;
}

export const getUserInfo = (data: unknown): GetUserInfoAction => ({
  type: 'GET_USER_INFO',
  data,
});
