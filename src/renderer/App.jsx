import React, { useState } from 'react';
import { Layout, Menu } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined, AppstoreOutlined } from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const { Header, Sider, Content } = Layout;

const App = () => {
    const [collapsed, setCollapsed] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();

    const items = [
        {
            key: 'A',
            label: 'A',
            icon: <AppstoreOutlined />,
            children: [
                { key: '/a/1', label: 'A-1' },
                { key: '/a/2', label: 'A-2' }
            ]
        },
        {
            key: 'B',
            label: 'B',
            icon: <AppstoreOutlined />,
            children: [
                { key: '/b/2', label: 'B-2' }
            ]
        }
    ];

    const onMenuClick = (e) => {
        // only navigate for leaf routes (we used path keys for leaves)
        if (e.key && e.key.startsWith('/')) {
            navigate(e.key);
        }
    };

    // select active menu item by path
    const selectedKeys = [location.pathname];

    return (
        <Layout style={{ minHeight: '100vh' }}>
            <Sider collapsible collapsed={collapsed} onCollapse={(val) => setCollapsed(val)}>
                <div style={{ height: 32, margin: 16, color: 'white', textAlign: 'center' }}>
                    {collapsed ? 'AI' : 'All In My App'}
                </div>
                <Menu theme="dark" mode="inline" items={items} onClick={onMenuClick} selectedKeys={selectedKeys} />
            </Sider>
            <Layout>
                <Header style={{ padding: 8, background: '#fff', display: 'flex', alignItems: 'center' }}>
                    {React.createElement(collapsed ? MenuUnfoldOutlined : MenuFoldOutlined, {
                        onClick: () => setCollapsed(!collapsed),
                        style: { fontSize: 18 }
                    })}
                    <div style={{ marginLeft: 12, fontWeight: 600 }}>管理平台</div>
                </Header>
                <Content style={{ margin: '16px' }}>
                    <div style={{ padding: 24, minHeight: 360, background: '#fff' }}>
                        <Outlet />
                    </div>
                </Content>
            </Layout>
        </Layout>
    );
};

export default App;