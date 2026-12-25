part of '../cycle_graph.dart';

enum CycleNodeState { completed, current, upcoming, notTaken, returned }

enum CycleEdgeState { taken, current, upcoming, notTaken }
