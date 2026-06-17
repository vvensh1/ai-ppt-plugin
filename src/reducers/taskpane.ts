import * as Immutable from 'immutable';
import { AnyAction } from 'redux';

type TaskpaneState = Immutable.Map<string, unknown>;

const defaultState: TaskpaneState = Immutable.Map({
  isLoading: false,
  error:     null,
});

export default function taskpane(
  state: TaskpaneState = defaultState,
  action: AnyAction,
): TaskpaneState {
  switch (action.type) {
    // T1.4: 添加 GENERATE_START / GENERATE_SUCCESS / GENERATE_ERROR
    default:
      return state;
  }
}
