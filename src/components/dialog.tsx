import React, { Component } from 'react';
import { connect, ConnectedProps } from 'react-redux';
import axios from 'axios';
import {
  getDocName, createTaskpane, newDoc,
  addString, closeDoc, setDemoSpan, openWeb,
} from '../actions/dialog';
import { RootState } from '../reducers';
import './dialog.css';

const mapStateToProps = (state: RootState) => ({
  docName:  state.dialog.get('docName')  as string | null,
  demoSpan: state.dialog.get('demoSpan') as string,
});

const mapDispatchToProps = {
  getDocName, createTaskpane, newDoc,
  addString, closeDoc, setDemoSpan, openWeb,
};

const connector = connect(mapStateToProps, mapDispatchToProps);
type Props = ConnectedProps<typeof connector>;

class Dialog extends Component<Props> {
  componentDidMount() {
    axios.get<string>('/.debugTemp/NotifyDemoUrl').then(res => {
      this.props.setDemoSpan(res.data);
    });
  }

  render() {
    const { docName, demoSpan } = this.props;
    return (
      <div>
        <div className="divItem">
          这是一个网页，按<span className="debug">"F12"</span>可以打开调试器。
        </div>
        <div className="divItem">
          这个示例展示了wps加载项的相关基础能力，与B/S业务系统的交互，请用浏览器打开：
          <span className="docs" onClick={() => this.props.openWeb()}>{demoSpan}</span>
        </div>
        <div className="divItem">
          开发文档: <span className="docs">https://open.wps.cn/docs/office</span>
        </div>
        <div>
          <button onClick={() => this.props.getDocName()}>取文件名</button>
          <button onClick={() => this.props.createTaskpane()}>创建任务窗格</button>
          <button onClick={() => this.props.newDoc()}>新建文件</button>
          <button onClick={() => this.props.addString()}>文档开头添加字符串</button>
          <button onClick={() => this.props.closeDoc()}>关闭文件</button>
        </div>
        <hr />
        <div>文档文件名为：<span>{docName}</span></div>
      </div>
    );
  }
}

export default connector(Dialog);
