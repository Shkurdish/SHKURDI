import asyncio
import random
import logging

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

class Server:
    def __init__(self, name: str, capacity: int):
        self.name = name
        self.capacity = capacity
        self.current_connections = 0

    def add_connection(self):
        self.current_connections += 1
        load_percentage = (self.current_connections / self.capacity) * 100
        if load_percentage >= 80:
            logging.warning(f"ALERT: Server {self.name} is approaching 100% CPU load! Current load: {load_percentage:.1f}% ({self.current_connections}/{self.capacity} connections)")

    def remove_connection(self):
        if self.current_connections > 0:
            self.current_connections -= 1

class LoadBalancer:
    def __init__(self, servers):
        self.servers = servers

    def get_least_connections_server(self):
        # Find the server with the minimum current connections
        least_connections = min(server.current_connections for server in self.servers)

        # In case of a tie, filter all servers with the minimum connections and pick a random one
        candidates = [server for server in self.servers if server.current_connections == least_connections]
        return random.choice(candidates)

    def route_request(self):
        server = self.get_least_connections_server()
        logging.info(f"Routing request to {server.name} (Active connections: {server.current_connections})")
        return server

async def process_request(request_id: int, load_balancer: LoadBalancer):
    server = load_balancer.route_request()

    if server.current_connections >= server.capacity:
        logging.error(f"Request {request_id} dropped! {server.name} is at maximum capacity ({server.capacity}).")
        return

    server.add_connection()
    logging.info(f"Request {request_id} started on {server.name}. Total connections on {server.name}: {server.current_connections}")

    # Simulate processing time
    processing_time = random.uniform(0.1, 1.0)
    await asyncio.sleep(processing_time)

    server.remove_connection()
    logging.info(f"Request {request_id} completed on {server.name}. Total connections on {server.name}: {server.current_connections}")

async def run_simulation():
    # Initialize 3 backend servers with a capacity limit
    servers = [
        Server("Server-1", capacity=10),
        Server("Server-2", capacity=10),
        Server("Server-3", capacity=10)
    ]
    load_balancer = LoadBalancer(servers)

    logging.info("Starting Load Balancer Simulation...")

    # Generate 50 concurrent requests
    num_requests = 50
    tasks = []
    for i in range(1, num_requests + 1):
        tasks.append(asyncio.create_task(process_request(i, load_balancer)))
        # Add a slight random delay between incoming requests
        await asyncio.sleep(random.uniform(0.01, 0.05))

    await asyncio.gather(*tasks)
    logging.info("Simulation completed.")

if __name__ == "__main__":
    asyncio.run(run_simulation())
