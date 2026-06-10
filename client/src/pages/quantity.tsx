import { motion } from 'framer-motion';
import { Tabs } from '@mantine/core';

import QuantityHour from '../components/quantityHour';
import QuantityDay from '../components/quantityDay';
import QuantityMonth from '../components/quantityMonth';
import QuantityYear from '../components/quantityYear';

const QuantityPage = () => {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
        >
            <Tabs defaultValue="day">
                <Tabs.List>
                    <Tabs.Tab value="hour">Sản lượng giờ</Tabs.Tab>
                    <Tabs.Tab value="day">Sản lượng ngày</Tabs.Tab>
                    <Tabs.Tab value="month">Sản lượng tháng</Tabs.Tab>
                    <Tabs.Tab value="year">Sản lượng năm</Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="hour">
                    <QuantityHour />
                </Tabs.Panel>

                <Tabs.Panel value="day">
                    <QuantityDay />
                </Tabs.Panel>

                <Tabs.Panel value="month">
                    <QuantityMonth />
                </Tabs.Panel>

                <Tabs.Panel value="year">
                    <QuantityYear />
                </Tabs.Panel>
            </Tabs>
        </motion.div>
    );
};

export default QuantityPage;
